// Menu screens: title with honest content counts, deploy roster picker,
// mission results with rank, the between-mission shop, the codex of
// classes/foes/terrain/abilities, campaign victory, and the help overlay.
'use strict';

EG.backdrop = function backdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#241a2e');
  grad.addColorStop(0.55, '#33200f');
  grad.addColorStop(1, '#17100b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 46; i++) {
    const x = EG.hash2(i, 7, 3) * 1280;
    const y = (EG.hash2(i, 11, 5) * 720 + now / 60 * (0.4 + EG.hash2(i, 3, 1)))
      % 720;
    ctx.fillStyle = 'rgba(255,' + (140 + i % 80) + ',60,0.55)';
    ctx.beginPath(); ctx.arc(x, 720 - y, 1.8 + (i % 3), 0, 7); ctx.fill();
  }
};

EG.drawTitle = function drawTitle(ctx, now) {
  EG.backdrop(ctx, now);
  EG.text(ctx, 'EMBERGRID', 640, 118, 92, '#ffd94c', 'center', true);
  EG.text(ctx, 'Wardens of the Ashen Isles', 640, 176, 30,
    '#f3e7cf', 'center');
  EG.text(ctx, 'The isles are going dark, one beacon at a time. '
    + 'Lead six wardens, read the turn order,', 640, 224, 18,
    '#d9c9a8', 'center');
  EG.text(ctx, 'preview every blow — and relight them all.',
    640, 250, 18, '#d9c9a8', 'center');
  EG.panel(ctx, 290, 282, 700, 64);
  EG.text(ctx, '8 campaign missions · 8 warden classes · 16 abilities',
    640, 304, 21, '#7de8b0', 'center', true);
  EG.text(ctx, '13 ashbound kinds incl. 3 bosses · 9 terrain types · '
    + '6 status effects', 640, 330, 19, '#7de8b0', 'center', true);
  const saved = EG.loadGame();
  let y = 384;
  ['Story', 'Normal', 'Ember'].forEach((diff, i) => {
    EG.button(ctx, 340 + i * 210, y, 190, 54, 'New game · ' + diff, () => {
      EG.G.campaign = EG.newCampaign(diff);
      EG.G.deployPick = EG.G.campaign.roster.slice(0, 6).map((r) => r.name);
      EG.G.screen = 'deploy';
      EG.saveGame();
    }, { font: 17, fill: diff === 'Normal' ? '#7a3a1e' : '#5a3d22' });
  });
  y += 74;
  if (saved) {
    EG.button(ctx, 470, y, 340, 52,
      'Continue campaign (Mission ' + (saved.missionIdx + 1) + ')', () => {
        EG.G.campaign = saved;
        EG.G.deployPick = saved.roster.slice(0, 6).map((r) => r.name);
        EG.G.screen = 'deploy';
      }, { font: 17, fill: '#2e5a4a' });
    y += 68;
  }
  EG.button(ctx, 470, y, 160, 48, 'Codex', () => {
    if (!EG.G.campaign) EG.G.campaign = EG.newCampaign('Normal');
    EG.G.screen = 'codex';
  }, { font: 17 });
  EG.button(ctx, 650, y, 160, 48, 'How to play', () => {
    EG.G.help = true;
  }, { font: 17 });
  EG.text(ctx, 'Keyboard + mouse · Every attack shows a damage forecast '
    + 'before you commit · Progress saves in your browser',
    640, 668, 15, '#a89878', 'center');
};

EG.drawDeploy = function drawDeploy(ctx, now) {
  EG.backdrop(ctx, now);
  const camp = EG.G.campaign;
  const mission = EG.MISSIONS[Math.min(camp.missionIdx,
    EG.MISSIONS.length - 1)];
  EG.text(ctx, mission.name, 640, 56, 40, '#ffd94c', 'center', true);
  EG.text(ctx, EG.BIOMES[mission.biome].label + ' · ' + mission.goal,
    640, 96, 20, '#7de8b0', 'center', true);
  mission.intro.forEach((line, i) =>
    EG.text(ctx, line, 640, 130 + i * 26, 17, '#d9c9a8', 'center'));
  EG.text(ctx, 'Choose 6 wardens to deploy ('
    + EG.G.deployPick.length + ' / 6 selected) · Gold ' + camp.gold
    + ' · Potions ' + camp.potions, 640, 206, 18, '#f3e7cf',
    'center', true);
  camp.roster.forEach((r, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 70 + col * 232, y = 238 + row * 168;
    const picked = EG.G.deployPick.includes(r.name);
    const cls = EG.CLASSES[r.cls];
    EG.panel(ctx, x, y, 216, 152,
      picked ? 'rgba(46,90,74,0.95)' : 'rgba(29,21,15,0.94)');
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(x + 34, y + 36, 22, 0, 7); ctx.fill();
    EG.drawWeapon(ctx, cls.weapon, x + 26, y + 38, 0.9, '#fff8ea');
    EG.text(ctx, r.name, x + 66, y + 28, 18, '#ffffff', 'left', true);
    EG.text(ctx, cls.name + ' · Lv ' + r.level, x + 66, y + 52, 14,
      '#d9c9a8');
    EG.text(ctx, 'HP ' + (cls.hp + (r.level - 1) * 4) + '  ATK '
      + (cls.atk + r.level - 1 + r.gear.atk) + '  DEF ' + cls.def
      + '  SPD ' + cls.spd, x + 14, y + 84, 14.5, '#f3e7cf');
    EG.text(ctx, cls.trait + ': ' + cls.traitText, x + 14, y + 108,
      12.5, '#c9e8dd');
    EG.button(ctx, x + 14, y + 118, 188, 28,
      picked ? '✓ Deployed' : 'Deploy', () => {
        if (picked) {
          EG.G.deployPick = EG.G.deployPick.filter((n) => n !== r.name);
        } else if (EG.G.deployPick.length < 6) {
          EG.G.deployPick.push(r.name);
        }
      }, { font: 15, fill: picked ? '#2e5a4a' : '#5a3d22' });
  });
  EG.button(ctx, 430, 592, 200, 56, '⚔  BEGIN MISSION', () => {
    EG.rngState = (Date.now() % 2147483647) || 7;
    EG.startBattle(mission, EG.G.deployPick);
  }, { disabled: EG.G.deployPick.length !== 6, font: 18,
       fill: '#7a3a1e' });
  EG.button(ctx, 650, 592, 200, 56, 'Shop & Codex', () => {
    EG.G.screen = 'shop';
  }, { font: 17 });
};

EG.drawResult = function drawResult(ctx, now) {
  EG.backdrop(ctx, now);
  const r = EG.G.lastResult;
  const camp = EG.G.campaign;
  EG.text(ctx, r.won ? 'MISSION COMPLETE' : 'MISSION FAILED', 640, 110,
    54, r.won ? '#7de8b0' : '#ff9a7a', 'center', true);
  EG.text(ctx, r.missionName, 640, 160, 22, '#f3e7cf', 'center');
  EG.text(ctx, r.headline, 640, 196, 19, '#d9c9a8', 'center');
  if (r.won) {
    ctx.fillStyle = '#ffd94c';
    ctx.beginPath(); ctx.arc(640, 292, 58, 0, 7); ctx.fill();
    EG.text(ctx, r.rank, 640, 296, 72, '#5a3d10', 'center', true);
    EG.text(ctx, 'RANK', 640, 368, 16, '#d9a55c', 'center', true);
  }
  EG.panel(ctx, 390, 396, 500, 128);
  EG.text(ctx, 'Rounds used: ' + r.rounds
    + '      Wardens fallen: ' + r.fallen, 640, 428, 18,
    '#f3e7cf', 'center');
  EG.text(ctx, 'Gold +' + r.goldGain + '      XP +' + r.xpGain
    + ' to deployed wardens', 640, 460, 18, '#ffd94c', 'center');
  r.levelUps.slice(0, 2).forEach((line, i) =>
    EG.text(ctx, '★ ' + line, 640, 492 + i * 24, 16, '#7de8b0',
      'center', true));
  if (r.won && !r.skirmish) {
    EG.button(ctx, 430, 552, 200, 56, 'Shop, then next →', () => {
      camp.missionIdx++;
      EG.saveGame();
      EG.G.screen = 'shop';
    }, { font: 17, fill: '#7a3a1e' });
  } else if (r.won && r.skirmish) {
    EG.button(ctx, 430, 552, 200, 56, 'Back to campaign', () => {
      EG.G.screen = 'deploy';
    }, { font: 17, fill: '#7a3a1e' });
  } else {
    EG.button(ctx, 430, 552, 200, 56, 'Retry mission', () => {
      EG.G.screen = 'deploy';
    }, { font: 17, fill: '#7a3a1e' });
  }
  EG.button(ctx, 650, 552, 200, 56, 'Title screen', () => {
    EG.G.screen = 'title';
  }, { font: 17 });
};

EG.drawVictory = function drawVictory(ctx, now) {
  EG.backdrop(ctx, now);
  const camp = EG.G.campaign;
  const r = EG.G.lastResult;
  EG.text(ctx, '★  CAMPAIGN COMPLETE  ★', 640, 104, 54, '#ffd94c',
    'center', true);
  EG.text(ctx, 'The Hollow Beacon is out. One by one, every island '
    + 'relights its beacon,', 640, 160, 19, '#f3e7cf', 'center');
  EG.text(ctx, 'and the ash roads fill with lanterns again. '
    + 'The wardens can finally rest.', 640, 188, 19, '#f3e7cf',
    'center');
  ctx.fillStyle = '#ffd94c';
  ctx.beginPath(); ctx.arc(640, 282, 56, 0, 7); ctx.fill();
  EG.text(ctx, r.rank, 640, 286, 68, '#5a3d10', 'center', true);
  EG.text(ctx, 'FINAL MISSION RANK', 640, 356, 15, '#d9a55c',
    'center', true);
  const st = camp.stats;
  const acc = st.shots ? Math.round(st.hits / st.shots * 100) : 0;
  EG.panel(ctx, 340, 386, 600, 150);
  EG.text(ctx, '8 missions cleared · ' + st.kos + ' ashbound defeated',
    640, 420, 20, '#7de8b0', 'center', true);
  EG.text(ctx, 'Accuracy ' + acc + '% (' + st.hits + '/' + st.shots
    + ' strikes) · Wardens fallen ' + st.fallen, 640, 456, 18,
    '#f3e7cf', 'center');
  EG.text(ctx, 'Gold in the chest: ' + camp.gold
    + ' · Difficulty: ' + camp.difficulty, 640, 490, 18,
    '#ffd94c', 'center');
  EG.button(ctx, 360, 566, 220, 56, 'Skirmish mode', () => {
    EG.G.deployPick = camp.roster.slice(0, 6).map((w) => w.name);
    EG.startBattle(EG.skirmishMission(), EG.G.deployPick,
      { skirmish: true });
  }, { font: 17, fill: '#7a3a1e' });
  EG.button(ctx, 600, 566, 220, 56, 'New campaign', () => {
    EG.G.screen = 'title';
  }, { font: 17 });
  EG.button(ctx, 840, 566, 220, 56, 'Codex', () => {
    EG.G.screen = 'codex';
  }, { font: 17 });
};

EG.drawShop = function drawShop(ctx, now) {
  EG.backdrop(ctx, now);
  const camp = EG.G.campaign;
  EG.text(ctx, 'Lantern Market', 640, 56, 42, '#ffd94c', 'center', true);
  EG.text(ctx, 'Gold ' + camp.gold + ' · Potions ' + camp.potions
    + ' · Elixirs ' + camp.elixirs
    + ' · Gear fits the selected warden below', 640, 98, 18,
    '#f3e7cf', 'center');
  EG.SHOP.forEach((item, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 90 + col * 380, y = 128 + row * 150;
    EG.panel(ctx, x, y, 356, 134);
    EG.text(ctx, item.name, x + 18, y + 30, 21, '#ffffff', 'left', true);
    EG.text(ctx, item.price + ' gold', x + 338, y + 30, 17, '#ffd94c',
      'right', true);
    EG.text(ctx, item.text, x + 18, y + 66, 14.5, '#d9c9a8');
    EG.button(ctx, x + 18, y + 88, 150, 36, 'Buy', () => EG.buyItem(item),
      { disabled: camp.gold < item.price, font: 16 });
  });
  EG.text(ctx, 'Fit gear to:', 90, 452, 17, '#d9a55c', 'left', true);
  camp.roster.forEach((r, i) => {
    const x = 90 + (i % 5) * 224, y = 478 + Math.floor(i / 5) * 54;
    EG.button(ctx, x, y, 208, 44,
      r.name + ' · ' + EG.CLASSES[r.cls].name, () => {
        EG.G.shopWarden = i;
      }, { font: 13.5,
           fill: EG.G.shopWarden === i ? '#2e5a4a' : '#5a3d22' });
  });
  if (EG.G.message) {
    EG.text(ctx, EG.G.message, 640, 606, 17, '#7de8b0', 'center', true);
  }
  EG.button(ctx, 400, 632, 220, 52, 'Codex', () => {
    EG.G.screen = 'codex';
  }, { font: 17 });
  EG.button(ctx, 640, 632, 220, 52, 'To deployment →', () => {
    EG.G.message = '';
    EG.G.screen = 'deploy';
  }, { font: 17, fill: '#7a3a1e' });
};

EG.drawCodex = function drawCodex(ctx, now) {
  EG.backdrop(ctx, now);
  EG.text(ctx, 'Warden Codex', 640, 50, 40, '#ffd94c', 'center', true);
  const tabs = [['classes', '8 Classes'], ['abilities', '16 Abilities'],
    ['foes', '13 Ashbound'], ['terrain', '9 Terrain + 6 Status']];
  tabs.forEach(([key, label], i) => {
    EG.button(ctx, 250 + i * 205, 84, 190, 44, label, () => {
      EG.G.codexTab = key;
    }, { font: 16,
         fill: EG.G.codexTab === key ? '#7a3a1e' : '#5a3d22' });
  });
  EG.panel(ctx, 90, 146, 1100, 470);
  let y = 178;
  const line = (left, right, color) => {
    EG.text(ctx, left, 120, y, 16.5, color || '#ffffff', 'left', true);
    EG.text(ctx, right, 1160, y, 15, '#d9c9a8', 'right');
    y += 34;
  };
  if (EG.G.codexTab === 'classes') {
    Object.values(EG.CLASSES).forEach((c) => {
      line(c.name + '  —  ' + c.trait + ': ' + c.traitText,
        'HP ' + c.hp + ' ATK ' + c.atk + ' DEF ' + c.def + ' SPD '
        + c.spd + ' MOVE ' + c.move + ' RNG ' + c.rngMin + '-' + c.rngMax);
      EG.text(ctx, c.blurb, 120, y - 12, 13.5, '#a89878');
      y += 16;
    });
  } else if (EG.G.codexTab === 'abilities') {
    Object.values(EG.ABILITIES).forEach((a) => {
      if (y > 590) return;
      line(EG.CLASSES[a.cls].name + ' · ' + a.name
        + (a.slot === 2 ? ' (Lv 3)' : ''), a.text);
      y -= 8;
    });
  } else if (EG.G.codexTab === 'foes') {
    Object.values(EG.ENEMIES).forEach((e) => {
      if (y > 600) return;
      line((e.boss ? '★ ' : '') + e.name,
        'HP ' + e.hp + ' ATK ' + e.atk + ' DEF ' + e.def + ' SPD '
        + e.spd + ' · ' + e.blurb);
      y -= 8;
    });
  } else {
    Object.values(EG.TERRAIN).forEach((t) => line(t.name, t.blurb));
    y += 10;
    Object.values(EG.STATUS).forEach((s) =>
      line(s.letter + '  ' + s.name, s.text, s.color));
  }
  EG.button(ctx, 530, 638, 220, 50, 'Back', () => {
    EG.G.screen = EG.G.campaign && EG.G.campaign.missionIdx > 0
      ? 'deploy' : 'title';
  }, { font: 17 });
};

EG.drawHelp = function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,8,6,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  EG.panel(ctx, 290, 84, 700, 552);
  EG.text(ctx, 'How to play Embergrid', 640, 128, 34, '#ffd94c',
    'center', true);
  const lines = [
    'Units act one at a time in TURN ORDER (fastest first, top strip).',
    'On your activation: move on blue tiles and act, in any order.',
    'Red tiles are your attack range. Click a foe there to see the',
    'DAMAGE FORECAST — damage, hit %, crit % and their counterattack —',
    'then confirm or cancel. Nothing is spent until you confirm.',
    '',
    'Terrain matters: forests and rubble give cover, high ground',
    'extends ranged attacks, water soaks (lightning +50%), ember',
    'vents burn, beacons heal. Marked foes take +3 from every hit;',
    'shove enemies into hazards with Fault Push and Shield Slam.',
    '',
    'Abilities (keys 1-2) combo: mark, then focus; soak, then zap;',
    'smoke blocks ranged sight. Second abilities unlock at level 3.',
    'Objectives: rout, seize the beacon, defend, rescue and escape.',
    '',
    'Mouse: click tiles, foes and buttons. Keyboard: arrows/WASD,',
    'Enter confirm, Esc cancel, Space end turn, Tab ready warden,',
    'H help, M mute. Click any ashbound to see its threat range.',
  ];
  lines.forEach((line, i) =>
    EG.text(ctx, line, 640, 176 + i * 25, 16.5, '#f3e7cf', 'center'));
  EG.button(ctx, 550, 566, 180, 48, 'Close (H)', () => {
    EG.G.help = false;
  }, { font: 17, fill: '#7a3a1e' });
};

EG.render = function render() {
  const ctx = EG.ctx;
  if (!ctx) return;
  EG.buttons = [];
  const now = performance.now();
  const screen = EG.G.screen;
  if (screen === 'battle') EG.drawBattle(ctx, now);
  else if (screen === 'deploy') EG.drawDeploy(ctx, now);
  else if (screen === 'result') EG.drawResult(ctx, now);
  else if (screen === 'shop') EG.drawShop(ctx, now);
  else if (screen === 'codex') EG.drawCodex(ctx, now);
  else if (screen === 'victory') EG.drawVictory(ctx, now);
  else EG.drawTitle(ctx, now);
  if (EG.G.help) EG.drawHelp(ctx);
};
