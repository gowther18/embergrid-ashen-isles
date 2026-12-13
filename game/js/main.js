// Embergrid game flow: campaign state, battle activations, combat
// resolution, objectives, shop and codex routing, keyboard and mouse
// input, save games, and the deterministic screenshot demo states.
'use strict';

EG.G = {
  screen: 'title', help: false, codexTab: 'classes',
  campaign: null, battle: null, deployPick: [], message: '',
  speedFast: false, lastResult: null,
};

EG.rngState = 123456789;
EG.rng = function rng() {
  EG.rngState |= 0; EG.rngState = EG.rngState + 0x6D2B79F5 | 0;
  let t = Math.imul(EG.rngState ^ EG.rngState >>> 15, 1 | EG.rngState);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
EG.roll = (pct) => EG.rng() * 100 < pct;

EG.newCampaign = function newCampaign(difficulty) {
  return {
    missionIdx: 0, difficulty: difficulty || 'Normal', gold: 120,
    potions: 2, elixirs: 1,
    roster: EG.ROSTER_SEED.map((r) => ({ name: r.name, cls: r.cls,
      level: 1, xp: 0, gear: { atk: 0, def: 0, move: 0, hit: 0 } })),
    stats: { kos: 0, rounds: 0, shots: 0, hits: 0, fallen: 0 },
  };
};

EG.saveGame = function saveGame() {
  try { localStorage.setItem('embergrid-save',
    JSON.stringify(EG.G.campaign)); } catch (e) { /* private mode */ }
};
EG.loadGame = function loadGame() {
  try {
    const raw = localStorage.getItem('embergrid-save');
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
};

let unitSeq = 0;
EG.makeWarden = function makeWarden(entry, x, y) {
  const c = EG.CLASSES[entry.cls];
  const lv = entry.level - 1;
  return { id: ++unitSeq, side: 'warden', cls: entry.cls, name: entry.name,
    x, y, level: entry.level, rosterRef: entry,
    maxhp: c.hp + lv * 4, hp: c.hp + lv * 4,
    atk: c.atk + lv + entry.gear.atk, def: c.def + Math.floor(lv / 2)
      + entry.gear.def,
    spd: c.spd, move: c.move + entry.gear.move,
    rngMin: c.rngMin, rngMax: c.rngMax, hit: c.hit + entry.gear.hit,
    crit: c.crit, weapon: c.weapon, color: c.color, trim: c.trim,
    status: {}, cd: {}, acted: false, moved: false, scale: 1 };
};

EG.makeEnemy = function makeEnemy(kind, x, y, difficulty) {
  const e = EG.ENEMIES[kind];
  const mult = difficulty === 'Story' ? 0.8
    : difficulty === 'Ember' ? 1.25 : 1;
  return { id: ++unitSeq, side: 'ash', kind, name: e.name, x, y,
    maxhp: Math.round(e.hp * mult), hp: Math.round(e.hp * mult),
    atk: Math.round(e.atk * mult), def: e.def, spd: e.spd, move: e.move,
    rngMin: e.rngMin, rngMax: e.rngMax, hit: e.hit, crit: e.crit,
    weapon: e.weapon, color: e.color, trim: '#2a2226', xp: e.xp,
    boss: !!e.boss, scale: e.scale || 1, healer: !!e.healer,
    splash: !!e.splash, onHit: e.onHit, evadeBonus: e.evadeBonus || 0,
    status: {}, cd: {}, acted: false, moved: false, level: 1 };
};

EG.startBattle = function startBattle(mission, pickedNames, opts) {
  const o = opts || {};
  const camp = EG.G.campaign;
  const units = [];
  pickedNames.forEach((name, i) => {
    const entry = camp.roster.find((r) => r.name === name);
    const spot = mission.deploy[i];
    units.push(EG.makeWarden(entry, spot[0], spot[1]));
  });
  mission.foes.forEach(([kind, x, y]) =>
    units.push(EG.makeEnemy(kind, x, y, camp.difficulty)));
  EG.G.battle = {
    mission, map: mission.map, biome: EG.BIOMES[mission.biome],
    units, round: 1, order: [], turnIdx: -1, activeId: null,
    log: [], smoke: new Set(), mode: 'idle', forecast: null,
    abilityKey: null, hover: null, cursor: { x: 2, y: 4 },
    floaters: [], particles: [], animating: false,
    captive: mission.captive ? { x: mission.captive[0],
      y: mission.captive[1] } : null,
    freed: false,
    exit: mission.exit ? { x: mission.exit[0], y: mission.exit[1] } : null,
    skirmish: !!o.skirmish, over: false, threatFor: null,
  };
  EG.G.screen = 'battle';
  EG.log('The wardens take the field. ' + mission.goal + '.');
  EG.newRound();
};

EG.log = function log(text) {
  const b = EG.G.battle;
  if (!b) return;
  b.log.push(text);
  if (b.log.length > 30) b.log.shift();
};

EG.activeUnit = function activeUnit() {
  const b = EG.G.battle;
  return b ? b.units.find((u) => u.id === b.activeId) || null : null;
};

EG.newRound = function newRound() {
  const b = EG.G.battle;
  b.units.forEach((u) => {
    u.acted = false; u.moved = false;
    Object.keys(u.cd).forEach((k) => { if (u.cd[k] > 0) u.cd[k]--; });
    const terr = EG.terrainAt(b, u.x, u.y);
    if (u.hp > 0 && terr.key === 'beacon' && u.side === 'warden') {
      u.hp = Math.min(u.maxhp, u.hp + 4);
    }
    if (u.hp > 0 && terr.key === 'water') u.status.soaked = 2;
  });
  b.order = b.units.filter((u) => u.hp > 0)
    .sort((a, c) => c.spd - a.spd
      || (a.side === c.side ? a.name.localeCompare(c.name)
        : a.side === 'warden' ? -1 : 1))
    .map((u) => u.id);
  b.turnIdx = -1;
  EG.nextActivation();
};

EG.nextActivation = function nextActivation() {
  const b = EG.G.battle;
  if (!b || b.over) return;
  b.mode = 'idle'; b.forecast = null; b.abilityKey = null;
  while (true) {
    b.turnIdx++;
    if (b.turnIdx >= b.order.length) {
      b.round++;
      EG.G.campaign.stats.rounds++;
      if (b.mission.objective === 'defend'
          && b.round > b.mission.rounds) {
        return EG.endBattle(true, 'The beacon still burns. Held!');
      }
      EG.log('— Round ' + b.round + ' —');
      return EG.newRound();
    }
    const unit = b.units.find((u) => u.id === b.order[b.turnIdx]);
    if (!unit || unit.hp <= 0) continue;
    b.activeId = unit.id;
    b.cursor = { x: unit.x, y: unit.y };
    if (unit.status.burn) {
      EG.hurt(unit, 3, 'burning');
      EG.log(unit.name + ' burns for 3.');
      if (unit.hp <= 0) { EG.onKo(unit, null); if (b.over) return; continue; }
    }
    const terr = EG.terrainAt(b, unit.x, unit.y);
    if (terr.key === 'lava') {
      EG.hurt(unit, 6, 'vent');
      EG.log(unit.name + ' stands in an ember vent: 6 damage.');
      if (unit.hp <= 0) { EG.onKo(unit, null); if (b.over) return; continue; }
    }
    if (unit.status.stunned) {
      delete unit.status.stunned;
      EG.log(unit.name + ' is stunned and loses the turn.');
      EG.floater(unit, 'STUNNED', '#e8e8f0');
      continue;
    }
    ['burn', 'soaked', 'marked', 'hasted'].forEach((s) => {
      if (unit.status[s]) {
        unit.status[s]--;
        if (unit.status[s] <= 0) delete unit.status[s];
      }
    });
    break;
  }
  const unit = EG.activeUnit();
  if (unit.side === 'ash') {
    b.animating = true;
    setTimeout(() => EG.runEnemyActivation(unit),
      EG.G.speedFast ? 120 : 420);
  }
};

EG.floater = function floater(unit, text, color) {
  const b = EG.G.battle;
  if (b) b.floaters.push({ x: unit.x, y: unit.y, text, color,
    born: performance.now() });
};

EG.hurt = function hurt(unit, amount, source) {
  let left = amount;
  if (unit.status.shielded && source !== 'burning' && source !== 'vent') {
    const absorbed = Math.min(8, left);
    left -= absorbed;
    delete unit.status.shielded;
    EG.floater(unit, 'WARD -' + absorbed, '#9ad17d');
  }
  unit.hp = Math.max(0, unit.hp - left);
  return left;
};

EG.onKo = function onKo(unit, killer) {
  const b = EG.G.battle;
  EG.floater(unit, 'KO', '#ffd94c');
  EG.audio.ko();
  EG.log(unit.name + ' is down!');
  EG.burst(unit.x, unit.y, unit.color, 16);
  if (unit.side === 'ash') {
    EG.G.campaign.stats.kos++;
    if (killer && killer.rosterRef) killer.rosterRef.xp += unit.xp || 30;
  } else {
    EG.G.campaign.stats.fallen++;
  }
  EG.checkObjectives();
};

EG.burst = function burst(x, y, color, n) {
  const b = EG.G.battle;
  if (!b) return;
  for (let i = 0; i < n; i++) {
    b.particles.push({ x, y, vx: (EG.rng() - 0.5) * 0.09,
      vy: -EG.rng() * 0.08 - 0.02, life: 1, color });
  }
};

// One strike with full feedback: hit roll, crit, status, counterattack.
EG.resolveStrike = function resolveStrike(att, def, opts) {
  const o = opts || {};
  const b = EG.G.battle;
  const f = EG.forecast(b, att, def, o);
  if (att.side === 'warden') EG.G.campaign.stats.shots++;
  if (att.weapon === 'bow') EG.audio.bow();
  else if (att.weapon === 'bolt') EG.audio.zap();
  else EG.audio.swing();
  if (!EG.roll(f.hit)) {
    EG.audio.miss();
    const why = f.notes.length ? ' (' + f.notes[0] + ')' : '';
    EG.floater(def, 'MISS', '#cfd8e3');
    EG.log(att.name + ' misses ' + def.name + why + '.');
    return false;
  }
  if (att.side === 'warden') EG.G.campaign.stats.hits++;
  const crit = EG.roll(f.crit);
  const dmg = crit ? f.critDmg : f.dmg;
  const dealt = EG.hurt(def, dmg, 'hit');
  if (crit) EG.audio.crit(); else EG.audio.hit();
  EG.floater(def, (crit ? 'CRIT ' : '') + '-' + dealt,
    crit ? '#ffd94c' : '#ff9a7a');
  EG.burst(def.x, def.y, crit ? '#ffd94c' : '#ff7a33', crit ? 18 : 10);
  EG.log(att.name + ' hits ' + def.name + ' for ' + dealt
    + (crit ? ' (critical!)' : '') + '.');
  const status = o.status || att.onHit
    || (att.cls === 'cindermage' ? 'burn' : null);
  if (status && def.hp > 0) {
    def.status[status] = status === 'stunned' ? 1 : 2;
    EG.log(def.name + ' is now ' + EG.STATUS[status].name.toLowerCase() + '.');
  }
  if (o.push && def.hp > 0) EG.pushUnit(att, def, o.push);
  if (def.hp <= 0) { EG.onKo(def, att); return true; }
  if (o.counter !== false && f.counter) {
    setTimeout(() => {
      if (att.hp > 0 && def.hp > 0 && !b.over) {
        EG.log(def.name + ' counterattacks!');
        EG.resolveStrike(def, att, { counter: false });
        EG.afterAction();
      }
    }, EG.G.speedFast ? 140 : 380);
  }
  return true;
};

EG.pushUnit = function pushUnit(att, def, tiles) {
  const b = EG.G.battle;
  const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
  for (let i = 0; i < tiles; i++) {
    const nx = def.x + dx, ny = def.y + dy;
    if (!EG.inBoard(nx, ny) || EG.unitAt(b, nx, ny)
        || EG.terrainAt(b, nx, ny).cost >= 99) {
      def.status.stunned = 1;
      EG.log(def.name + ' slams into an obstacle: stunned!');
      EG.hurt(def, 3, 'slam');
      if (def.hp <= 0) EG.onKo(def, att);
      return;
    }
    def.x = nx; def.y = ny;
  }
  const terr = EG.terrainAt(b, def.x, def.y);
  if (terr.key === 'lava') EG.log(def.name + ' lands in an ember vent!');
  if (terr.key === 'water') { def.status.soaked = 2;
    EG.log(def.name + ' splashes down soaked.'); }
};

EG.useAbility = function useAbility(unit, key, tx, ty) {
  const b = EG.G.battle;
  const ab = EG.ABILITIES[key];
  unit.cd[key] = ab.cd;
  unit.acted = true;
  EG.log(unit.name + ' uses ' + ab.name + '!');
  const target = EG.unitAt(b, tx, ty);
  if (ab.kind === 'self') {
    if (ab.status) unit.status[ab.status] = ab.status === 'shielded' ? 99 : 2;
    if (key === 'aegisWall') {
      b.units.filter((u) => u.hp > 0 && u.side === 'warden'
        && EG.dist(u, unit) <= 1)
        .forEach((u) => { u.status.shielded = 99; });
    }
    if (key === 'slipstream') unit.moved = false;
    EG.audio.heal();
    EG.floater(unit, ab.name.toUpperCase(), '#9ad17d');
  } else if (ab.kind === 'heal' && target) {
    target.hp = Math.min(target.maxhp, target.hp + ab.power);
    if (unit.cls === 'mistmender') {
      delete target.status.burn; delete target.status.stunned;
    }
    if (ab.status) { target.status[ab.status] = 2;
      target.status.shielded = 99; }
    EG.audio.heal();
    EG.floater(target, '+' + ab.power + ' HP', '#7de8b0');
    EG.log(target.name + ' recovers ' + ab.power + ' HP.');
  } else if (ab.kind === 'veil') {
    [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx, dy]) => {
      if (EG.inBoard(tx + dx, ty + dy)) b.smoke.add(EG.key(tx + dx, ty + dy));
    });
    EG.log('Smoke rolls over the field, blocking ranged sight.');
  } else if (ab.kind === 'blast') {
    EG.audio.boom();
    const tiles = [[0,0],[1,0],[-1,0],[0,1],[0,-1]];
    tiles.forEach(([dx, dy]) => EG.burst(tx + dx, ty + dy, '#ff9a3c', 8));
    b.units.filter((u) => u.hp > 0 && u.side !== unit.side
      && Math.abs(u.x - tx) + Math.abs(u.y - ty) <= 1)
      .forEach((foe) => EG.resolveStrike(unit, foe,
        { power: ab.power, status: ab.status, counter: false }));
  } else if (ab.kind === 'chain' && target) {
    EG.audio.zap();
    EG.resolveStrike(unit, target, { power: ab.power, counter: false });
    b.units.filter((u) => u.hp > 0 && u.side !== unit.side && u !== target
      && EG.dist(u, target) <= 2).slice(0, 2)
      .forEach((foe) => {
        EG.log('The arc leaps to ' + foe.name + '!');
        EG.resolveStrike(unit, foe, { power: ab.power * 0.7,
          counter: false });
      });
  } else if (ab.kind === 'strike' && target) {
    const hits = ab.hits || 1;
    for (let i = 0; i < hits && target.hp > 0; i++) {
      EG.resolveStrike(unit, target, { power: ab.power,
        status: ab.status, push: ab.push, counter: i === hits - 1 });
    }
  }
  EG.afterAction();
};

EG.moveUnitAlong = function moveUnitAlong(unit, path, done) {
  const b = EG.G.battle;
  let i = 0;
  const stepMs = EG.G.speedFast ? 45 : 110;
  const tick = () => {
    if (i >= path.length) { if (done) done(); return; }
    unit.x = path[i].x; unit.y = path[i].y;
    EG.audio.step();
    i++;
    setTimeout(tick, stepMs);
  };
  if (path.length && path[0].x === unit.x && path[0].y === unit.y) i = 1;
  tick();
};

EG.runEnemyActivation = function runEnemyActivation(unit) {
  const b = EG.G.battle;
  if (!b || b.over || unit.hp <= 0) { b.animating = false; return; }
  const plan = EG.planEnemyTurn(b, unit);
  EG.moveUnitAlong(unit, plan.path, () => {
    if (plan.heal && plan.heal.hp > 0) {
      plan.heal.hp = Math.min(plan.heal.maxhp, plan.heal.hp + 12);
      EG.audio.heal();
      EG.floater(plan.heal, '+12 HP', '#c9a0e8');
      EG.log(unit.name + ' mends ' + plan.heal.name + ' for 12.');
    } else if (plan.target && plan.target.hp > 0) {
      if (unit.splash) {
        const clustered = b.units.filter((u) => u.hp > 0
          && u.side === 'warden' && EG.dist(u, plan.target) <= 1);
        if (clustered.length >= 2) {
          EG.log(unit.name + ' slams the clustered wardens!');
          EG.audio.boom();
          clustered.forEach((w) => EG.resolveStrike(unit, w,
            { power: 0.8, counter: false }));
        } else {
          EG.resolveStrike(unit, plan.target, {});
        }
      } else {
        EG.resolveStrike(unit, plan.target, {});
      }
    } else {
      EG.log(unit.name + ' advances through the ash.');
    }
    unit.acted = true;
    setTimeout(() => {
      b.animating = false;
      if (!b.over) EG.nextActivation();
    }, EG.G.speedFast ? 160 : 460);
  });
};

EG.afterAction = function afterAction() {
  const b = EG.G.battle;
  if (!b || b.over) return;
  EG.checkObjectives();
  const unit = EG.activeUnit();
  if (unit && unit.side === 'warden' && unit.moved && unit.acted) {
    setTimeout(() => { if (!b.over) EG.endActivation(); }, 350);
  }
};

EG.endActivation = function endActivation() {
  const b = EG.G.battle;
  const unit = EG.activeUnit();
  if (unit && unit.side === 'warden') {
    if (b.mission.objective === 'seize'
        && EG.terrainAt(b, unit.x, unit.y).key === 'beacon') {
      return EG.endBattle(true, unit.name + ' claims the beacon!');
    }
    if (b.mission.objective === 'rescue' && b.freed && b.exit
        && unit.x === b.exit.x && unit.y === b.exit.y) {
      return EG.endBattle(true, 'Through the sky-gate, keeper safe!');
    }
  }
  EG.nextActivation();
};

EG.checkObjectives = function checkObjectives() {
  const b = EG.G.battle;
  if (!b || b.over) return;
  const ashLeft = b.units.filter((u) => u.hp > 0 && u.side === 'ash').length;
  const wardensLeft = b.units.filter((u) => u.hp > 0
    && u.side === 'warden').length;
  if (wardensLeft === 0) {
    return EG.endBattle(false, 'Every warden has fallen. The isles darken.');
  }
  if (b.mission.objective === 'rout' && ashLeft === 0) {
    return EG.endBattle(true, 'The field is clear. The beacon relights!');
  }
  if (b.mission.objective === 'defend' && ashLeft === 0) {
    return EG.endBattle(true, 'No ashbound remain to threaten the beacon.');
  }
};

EG.endBattle = function endBattle(won, headline) {
  const b = EG.G.battle;
  const camp = EG.G.campaign;
  b.over = true;
  const fallen = b.units.filter((u) => u.side === 'warden'
    && u.hp <= 0).length;
  let rank = 'C';
  if (won && fallen === 0 && b.round <= 6) rank = 'S';
  else if (won && fallen <= 1) rank = 'A';
  else if (won) rank = 'B';
  const goldGain = won ? 60 + b.round * 4 : 15;
  const xpGain = won ? 90 : 30;
  const levelUps = [];
  if (won) {
    camp.gold += goldGain;
    b.units.filter((u) => u.side === 'warden').forEach((u) => {
      u.rosterRef.xp += xpGain;
    });
    camp.roster.forEach((r) => {
      while (r.xp >= r.level * 120) {
        r.xp -= r.level * 120;
        r.level++;
        levelUps.push(r.name + ' reaches level ' + r.level
          + (r.level === 3 ? ' — second ability unlocked!' : ''));
      }
    });
  }
  EG.G.lastResult = { won, headline, rank, rounds: b.round, fallen,
    goldGain: won ? goldGain : 0, xpGain: won ? xpGain : 0, levelUps,
    missionName: b.mission.name, skirmish: b.skirmish,
    finalMission: !b.skirmish && camp.missionIdx >= EG.MISSIONS.length - 1 };
  if (won) EG.audio.fanfare();
  EG.saveGame();
  setTimeout(() => {
    EG.G.screen = (won && EG.G.lastResult.finalMission)
      ? 'victory' : 'result';
  }, 900);
};

// Six shop goods: two consumables for battle, four permanent gear pieces
// fitted to the warden selected in the shop.
EG.SHOP = [
  { key: 'potion', name: 'Ember Potion', price: 30, kind: 'stock',
    text: 'Use in battle: restore 16 HP to the active warden.' },
  { key: 'elixir', name: 'Dawn Elixir', price: 45, kind: 'stock',
    text: 'Use in battle: clear all ability cooldowns.' },
  { key: 'boots', name: 'Ashroad Boots', price: 90, kind: 'gear',
    stat: 'move', text: '+1 movement for the selected warden, forever.' },
  { key: 'scope', name: 'Tideglass Scope', price: 80, kind: 'gear',
    stat: 'hit', text: '+8 hit for the selected warden, forever.' },
  { key: 'charm', name: 'Ward Charm', price: 80, kind: 'gear',
    stat: 'def', text: '+1 defence for the selected warden, forever.' },
  { key: 'tonic', name: 'Ember Tonic', price: 90, kind: 'gear',
    stat: 'atk', text: '+1 attack for the selected warden, forever.' },
];
EG.G.shopWarden = 0;

EG.buyItem = function buyItem(item) {
  const camp = EG.G.campaign;
  if (camp.gold < item.price) { EG.G.message = 'Not enough gold.'; return; }
  camp.gold -= item.price;
  if (item.key === 'potion') camp.potions++;
  else if (item.key === 'elixir') camp.elixirs++;
  else camp.roster[EG.G.shopWarden].gear[item.stat] +=
    item.stat === 'hit' ? 8 : 1;
  EG.G.message = 'Bought ' + item.name + '.';
  EG.audio.heal();
  EG.saveGame();
};

// Seeded skirmish: a fresh island, a mixed ashbound pack, rout objective.
EG.skirmishMission = function skirmishMission(seed) {
  EG.rngState = seed || (Date.now() % 2147483647);
  const biomes = Object.keys(EG.BIOMES);
  const biome = biomes[Math.floor(EG.rng() * biomes.length)];
  const scatter = ['F', 'F', 'R', '^', '~', 'L', '#'];
  const map = [];
  for (let y = 0; y < 9; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      row += (x < 3 || EG.rng() > 0.16) ? '.'
        : scatter[Math.floor(EG.rng() * scatter.length)];
    }
    map.push(row);
  }
  const kinds = Object.keys(EG.ENEMIES).filter((k) => !EG.ENEMIES[k].boss);
  const foes = [];
  const used = new Set();
  while (foes.length < 7) {
    const x = 7 + Math.floor(EG.rng() * 5);
    const y = Math.floor(EG.rng() * 9);
    const k = EG.key(x, y);
    if (used.has(k) || map[y][x] === '#') continue;
    used.add(k);
    foes.push([kinds[Math.floor(EG.rng() * kinds.length)], x, y]);
  }
  return { name: 'Skirmish · ' + EG.BIOMES[biome].label, biome,
    objective: 'rout', goal: 'Rout the ashbound pack',
    intro: ['A nameless island, a hungry pack.'],
    map, deploy: [[0,2],[0,4],[0,6],[1,3],[1,5],[2,4]], foes };
};

// ---- Input: canvas clicks first hit buttons, then the board. ----
EG.buttons = [];
EG.handleClick = function handleClick(px, py) {
  EG.audio.wake();
  for (const btn of EG.buttons) {
    if (!btn.disabled && px >= btn.x && px <= btn.x + btn.w
        && py >= btn.y && py <= btn.y + btn.h) {
      EG.audio.click();
      btn.action();
      return;
    }
  }
  if (EG.G.screen !== 'battle' || EG.G.help) return;
  const b = EG.G.battle;
  if (!b || b.over || b.animating) return;
  const tile = EG.tileAtPixel(px, py);
  if (!tile) return;
  b.cursor = tile;
  EG.boardAction(tile.x, tile.y);
};

EG.boardAction = function boardAction(x, y) {
  const b = EG.G.battle;
  const unit = EG.activeUnit();
  if (!unit || unit.side !== 'warden') return;
  const clicked = EG.unitAt(b, x, y);

  if (b.mode === 'forecast') {
    if (clicked && b.forecast && clicked.id === b.forecast.defId) {
      EG.confirmForecast();
    } else { b.mode = 'idle'; b.forecast = null; }
    return;
  }
  if (b.mode === 'ability') {
    const ab = EG.ABILITIES[b.abilityKey];
    const tiles = EG.rangeTiles(b, unit, ab.rngMin, ab.rngMax);
    if (tiles.some((t) => t.x === x && t.y === y)) {
      const key = b.abilityKey;
      b.mode = 'idle'; b.abilityKey = null;
      EG.useAbility(unit, key, x, y);
    } else { b.mode = 'idle'; b.abilityKey = null; }
    return;
  }
  // Idle mode: attack a foe in range, inspect a foe, or move.
  if (clicked && clicked.side === 'ash' && !unit.acted) {
    const rng = EG.effectiveRange(b, unit);
    const d = EG.dist(unit, clicked);
    if (d >= rng.lo && d <= rng.hi
        && !EG.sightBlocked(b, unit, clicked)) {
      b.mode = 'forecast';
      b.forecast = { attId: unit.id, defId: clicked.id };
      EG.audio.click();
      return;
    }
    b.threatFor = clicked.id;
    EG.log(clicked.name + ': threat range shown. '
      + (EG.ENEMIES[clicked.kind] ? EG.ENEMIES[clicked.kind].blurb : ''));
    return;
  }
  if (clicked && clicked.side === 'ash') { b.threatFor = clicked.id; return; }
  b.threatFor = null;
  if (!unit.moved && !clicked) {
    const reach = EG.reachableTiles(b, unit);
    const node = reach.get(EG.key(x, y));
    if (node && node.cost > 0) {
      unit.moved = true;
      b.animating = true;
      EG.moveUnitAlong(unit, EG.pathTo(reach, x, y), () => {
        b.animating = false;
        const terr = EG.terrainAt(b, x, y);
        if (terr.key === 'water') unit.status.soaked = 2;
        if (b.captive && !b.freed
            && Math.abs(unit.x - b.captive.x)
             + Math.abs(unit.y - b.captive.y) <= 1) {
          b.freed = true;
          EG.log('The keeper is free! Reach the sky-gate to escape.');
          EG.audio.fanfare();
        }
        EG.afterAction();
      });
    }
  }
};

EG.confirmForecast = function confirmForecast() {
  const b = EG.G.battle;
  const att = b.units.find((u) => u.id === b.forecast.attId);
  const def = b.units.find((u) => u.id === b.forecast.defId);
  b.mode = 'idle'; b.forecast = null;
  if (!att || !def || def.hp <= 0) return;
  att.acted = true;
  EG.resolveStrike(att, def, {});
  EG.afterAction();
};

EG.handleKey = function handleKey(ev) {
  const k = ev.key.toLowerCase();
  EG.audio.wake();
  if (k === 'm') { EG.audio.muted = !EG.audio.muted; return; }
  if (k === 'h' || k === 'p') { EG.G.help = !EG.G.help; return; }
  if (EG.G.screen !== 'battle' || EG.G.help) return;
  const b = EG.G.battle;
  if (!b || b.over || b.animating) return;
  const unit = EG.activeUnit();
  const moves = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1],
    arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
  if (moves[k]) {
    b.cursor.x = Math.max(0, Math.min(11, b.cursor.x + moves[k][0]));
    b.cursor.y = Math.max(0, Math.min(8, b.cursor.y + moves[k][1]));
    ev.preventDefault();
  } else if (k === 'enter') {
    if (b.mode === 'forecast') EG.confirmForecast();
    else EG.boardAction(b.cursor.x, b.cursor.y);
  } else if (k === 'escape') {
    b.mode = 'idle'; b.forecast = null; b.abilityKey = null;
  } else if (k === ' ' && unit && unit.side === 'warden') {
    ev.preventDefault();
    EG.endActivation();
  } else if (k === 'tab') {
    ev.preventDefault();
    const ready = b.order.map((id) => b.units.find((u) => u.id === id))
      .filter((u) => u && u.hp > 0 && u.side === 'warden');
    if (ready.length) b.cursor = { x: ready[0].x, y: ready[0].y };
  } else if (['1','2','3','4'].includes(k) && unit
      && unit.side === 'warden' && !unit.acted) {
    const abilities = EG.abilitiesOf(unit.cls, unit.level);
    const pick = abilities[Number(k) - 1];
    if (pick && !unit.cd[pick.key]) {
      b.mode = 'ability'; b.abilityKey = pick.key;
    }
  }
};

// ---- Screenshot demo states: real battles arranged mid-action so the
// cover shows grid, ranges, turn order and forecast in one frame. ----
EG.demoCampaign = function demoCampaign(level) {
  const camp = EG.newCampaign('Normal');
  camp.roster.forEach((r) => { r.level = level; });
  camp.gold = 240; camp.potions = 3;
  return camp;
};

EG.arrange = function arrange(missionIdx, spots, round, names) {
  EG.G.campaign = EG.demoCampaign(4);
  EG.G.campaign.missionIdx = missionIdx;
  const mission = EG.MISSIONS[missionIdx];
  names = names || EG.G.campaign.roster.slice(0, 6).map((r) => r.name);
  EG.rngState = 987654321;
  EG.startBattle(mission, names);
  const b = EG.G.battle;
  b.round = round;
  b.animating = false;
  const placed = new Set();
  spots.forEach(([name, x, y, hp]) => {
    const u = b.units.find((w) => w.name === name && !placed.has(w.id));
    if (u) { placed.add(u.id); u.x = x; u.y = y; if (hp) u.hp = hp; }
  });
  return b;
};

EG.setActive = function setActive(b, name, actedNames) {
  const unit = b.units.find((u) => u.name === name);
  b.activeId = unit.id;
  b.order = b.units.filter((u) => u.hp > 0)
    .sort((a, c) => c.spd - a.spd).map((u) => u.id);
  b.turnIdx = b.order.indexOf(unit.id);
  (actedNames || []).forEach((n) => {
    const u = b.units.find((w) => w.name === n);
    if (u) { u.acted = true; u.moved = true; }
  });
  b.cursor = { x: unit.x, y: unit.y };
  return unit;
};

EG.shotCover = function shotCover() {
  const b = EG.arrange(1, [
    ['Sera Vane', 5, 4], ['Tomas Rill', 3, 2], ['Bram Odo', 4, 5],
    ['Ines Corda', 2, 6], ['Mira Solace', 3, 7], ['Kito Ashfall', 6, 2],
    ['Rust Hound', 6, 4, 14], ['Cinder Imp', 8, 5], ['Gloom Archer', 10, 3],
    ['Hex Acolyte', 11, 5], ['Rust Hound', 9, 7],
  ], 3);
  const sera = EG.setActive(b, 'Sera Vane', ['Kito Ashfall', 'Tomas Rill']);
  const hound = b.units.find((u) => u.name === 'Rust Hound' && u.x === 6);
  hound.status.marked = 2;
  b.units.find((u) => u.name === 'Cinder Imp').status.burn = 2;
  b.log = ['Kito Ashfall hits Rust Hound for 9.',
    'Tomas Rill misses Gloom Archer (Emberwood cover +20 evade).',
    'Sera Vane marks the Rust Hound: +3 damage from every hit.'];
  b.mode = 'forecast';
  b.forecast = { attId: sera.id, defId: hound.id };
};

EG.shotAbility = function shotAbility() {
  const b = EG.arrange(4, [
    ['Yuna Gale', 6, 4], ['Sera Vane', 4, 3], ['Bram Odo', 5, 6],
    ['Ines Corda', 3, 5], ['Mira Solace', 2, 4], ['Petra Holm', 6, 6],
    ['Slag Brute', 8, 3, 26], ['Siege Golem', 9, 5], ['Cinder Imp', 8, 6],
    ['Plague Bearer', 10, 7], ['Gloom Archer', 11, 3],
  ], 4, ['Yuna Gale', 'Sera Vane', 'Bram Odo', 'Ines Corda',
         'Mira Solace', 'Petra Holm']);
  EG.setActive(b, 'Yuna Gale', ['Ines Corda']);
  const brute = b.units.find((u) => u.name === 'Slag Brute');
  brute.status.soaked = 2;
  b.units.find((u) => u.name === 'Siege Golem').status.marked = 2;
  b.units.find((u) => u.name === 'Cinder Imp').status.burn = 1;
  b.units.find((u) => u.name === 'Bram Odo').status.shielded = 99;
  b.log = ['Ines Corda uses Cinder Nova! Three foes burning.',
    'Stormcall leaves the Slag Brute soaked: lightning +50%.',
    'Yuna Gale lines up Chain Arc across the foundry floor.'];
  b.mode = 'ability';
  b.abilityKey = 'chainArc';
  b.cursor = { x: brute.x, y: brute.y };
  b.hover = { x: brute.x, y: brute.y };
};

EG.shotBoss = function shotBoss() {
  const b = EG.arrange(7, [
    ['Sera Vane', 4, 4], ['Tomas Rill', 3, 2], ['Bram Odo', 5, 5],
    ['Ines Corda', 2, 6], ['Mira Solace', 3, 7], ['Kito Ashfall', 6, 3],
    ['The Hollow Beacon', 9, 4, 78], ['Sky Lancer', 8, 2],
    ['Mirror Wraith', 8, 6], ['Hex Acolyte', 10, 2],
    ['Siege Golem', 8, 4], ['Gloom Archer', 10, 6],
  ], 5);
  EG.setActive(b, 'Kito Ashfall', ['Sera Vane']);
  const boss = b.units.find((u) => u.boss);
  boss.status.marked = 2;
  b.units.find((u) => u.name === 'Mirror Wraith').status.burn = 2;
  b.log = ['The Hollow Beacon slams the clustered wardens!',
    'Sera Vane marks the Hollow Beacon: focus it down.',
    'Mira Solace mends Bram Odo for 14 HP.'];
};

EG.shotVictory = function shotVictory() {
  EG.G.campaign = EG.demoCampaign(6);
  EG.G.campaign.missionIdx = 7;
  EG.G.campaign.gold = 386;
  EG.G.campaign.stats = { kos: 47, rounds: 41, shots: 96, hits: 78,
    fallen: 3 };
  EG.G.lastResult = { won: true, rank: 'S', rounds: 6, fallen: 0,
    goldGain: 84, xpGain: 90, finalMission: true, skirmish: false,
    missionName: EG.MISSIONS[7].name,
    headline: 'The Hollow Beacon goes out. Every isle relights!',
    levelUps: ['Sera Vane reaches level 6', 'Yuna Gale reaches level 6'] };
  EG.G.screen = 'victory';
};

// ---- Boot ----
EG.boot = function boot() {
  const canvas = document.getElementById('board');
  EG.canvas = canvas;
  EG.ctx = canvas.getContext('2d');
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = (ev.clientX - rect.left) * 1280 / rect.width;
    const py = (ev.clientY - rect.top) * 720 / rect.height;
    EG.handleClick(px, py);
  });
  canvas.addEventListener('mousemove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = (ev.clientX - rect.left) * 1280 / rect.width;
    const py = (ev.clientY - rect.top) * 720 / rect.height;
    const b = EG.G.battle;
    if (b && EG.G.screen === 'battle') {
      b.hover = EG.tileAtPixel(px, py);
      if (b.hover) b.cursor = b.hover;
    }
  });
  window.addEventListener('keydown', EG.handleKey);
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot === 'cover') EG.shotCover();
  else if (shot === 'ability') EG.shotAbility();
  else if (shot === 'boss') EG.shotBoss();
  else if (shot === 'victory') EG.shotVictory();
  const frame = () => { EG.render(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
};

document.addEventListener('DOMContentLoaded', EG.boot);
