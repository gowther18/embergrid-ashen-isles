// Grid engine: movement ranges with terrain costs and zone of control,
// attack diamonds, sight lines, and the damage forecast both sides use.
'use strict';

EG.key = (x, y) => x + ',' + y;
EG.dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
EG.inBoard = (x, y) => x >= 0 && x < 12 && y >= 0 && y < 9;

EG.unitAt = function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
};

EG.moveBudget = function moveBudget(unit) {
  return unit.move + (unit.status.hasted ? 2 : 0);
};

// Breadth-first flood over terrain costs. Allies may be passed through,
// enemies block, and stepping beside an enemy ends the move (zone of
// control) unless the unit is hasted. Returns map key -> {cost, from}.
EG.reachableTiles = function reachableTiles(state, unit) {
  const budget = EG.moveBudget(unit);
  const seen = new Map();
  const start = EG.key(unit.x, unit.y);
  seen.set(start, { cost: 0, from: null, x: unit.x, y: unit.y });
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const curKey = EG.key(cur.x, cur.y);
    if (seen.get(curKey).cost < cur.cost) continue;
    const pinned = !unit.status.hasted && EG.besideEnemy(state, unit, cur.x, cur.y)
      && !(cur.x === unit.x && cur.y === unit.y);
    if (pinned) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!EG.inBoard(nx, ny)) continue;
      const terr = EG.terrainAt(state, nx, ny);
      if (terr.cost >= 99) continue;
      const occ = EG.unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + terr.cost;
      if (cost > budget) continue;
      const k = EG.key(nx, ny);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        seen.set(k, { cost, from: curKey, x: nx, y: ny });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  return seen;
};

EG.besideEnemy = function besideEnemy(state, unit, x, y) {
  return state.units.some((u) => u.hp > 0 && u.side !== unit.side
    && Math.abs(u.x - x) + Math.abs(u.y - y) === 1);
};

EG.pathTo = function pathTo(reach, x, y) {
  const path = [];
  let k = EG.key(x, y);
  while (k && reach.has(k)) {
    const node = reach.get(k);
    path.unshift({ x: node.x, y: node.y });
    k = node.from;
  }
  return path;
};

// Tiles a weapon or ability can touch from a position, honouring the
// high-ground range bonus for ranged attacks.
EG.rangeTiles = function rangeTiles(state, unit, rngMin, rngMax, from) {
  const pos = from || unit;
  let hi = rngMax;
  if (rngMax >= 2 && EG.terrainAt(state, pos.x, pos.y).key === 'high') hi += 1;
  const tiles = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const d = Math.abs(x - pos.x) + Math.abs(y - pos.y);
    if (d >= rngMin && d <= hi) tiles.push({ x, y });
  }
  return tiles;
};

EG.effectiveRange = function effectiveRange(state, unit, from) {
  const pos = from || unit;
  let hi = unit.rngMax;
  if (hi >= 2 && EG.terrainAt(state, pos.x, pos.y).key === 'high') hi += 1;
  return { lo: unit.rngMin, hi };
};

// Sight line for ranged attacks: walls and smoke tiles block it.
EG.sightBlocked = function sightBlocked(state, a, b) {
  if (EG.dist(a, b) <= 1) return false;
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / steps);
    const y = Math.round(a.y + (b.y - a.y) * i / steps);
    if (x === b.x && y === b.y) continue;
    if (EG.terrainAt(state, x, y).key === 'wall') return true;
    if (state.smoke.has(EG.key(x, y))) return true;
  }
  return false;
};

// The forecast: every modifier named, so a miss or a weak hit always has
// a visible reason. opts: {power, from} for abilities and previews.
EG.forecast = function forecast(state, att, def, opts) {
  const o = opts || {};
  const from = o.from || att;
  const notes = [];
  let dmg = Math.round(att.atk * (o.power || 1));
  let hit = att.hit;
  const defTerr = EG.terrainAt(state, def.x, def.y);
  const attTerr = EG.terrainAt(state, from.x, from.y);
  if (defTerr.evade) { hit -= defTerr.evade; notes.push(defTerr.name + ' cover +' + defTerr.evade + ' evade'); }
  if (defTerr.cover) { dmg -= defTerr.cover; notes.push(defTerr.name + ' soaks ' + defTerr.cover + ' damage'); }
  if (attTerr.key === 'high' && att.rngMax >= 2) { hit += 10; notes.push('High ground +10 hit'); }
  if (def.evadeBonus) { hit -= def.evadeBonus; notes.push(def.name + ' is hard to pin down'); }
  if (def.status.marked && att.side === 'warden') { dmg += 3; notes.push('Marked +3 damage'); }
  if (att.cls === 'lanternblade' && def.status.marked) { dmg += 2; notes.push('First Light +2'); }
  if (att.cls === 'stormherald' && def.status.soaked) {
    dmg = Math.round(dmg * 1.5); notes.push('Soaked: lightning +50%');
  }
  const behind = att.side !== def.side && EG.flankedBy(state, def, att);
  if (behind) { hit += 10; notes.push('Flanking +10 hit'); }
  if (att.cls === 'galerunner' && behind) { dmg += 3; notes.push('Tailwind +3'); }
  const guard = state.units.some((u) => u.hp > 0 && u !== def
    && u.side === def.side && u.cls === 'bulwark' && EG.dist(u, def) === 1);
  if (guard) { dmg -= 2; notes.push('Bulwark guard -2 damage'); }
  dmg = Math.max(1, dmg - def.def);
  hit = Math.max(5, Math.min(100, hit));
  const crit = att.crit;
  const critDmg = Math.round(dmg * 1.6);
  let counter = null;
  const rng = EG.effectiveRange(state, def);
  const d = EG.dist(from, def);
  if (!o.noCounter && d >= rng.lo && d <= rng.hi
      && !EG.sightBlocked(state, def, from)) {
    const back = EG.forecast(state, def, Object.assign({}, att, from),
      { noCounter: true, from: def });
    counter = { dmg: back.dmg, hit: back.hit };
  }
  return { dmg, hit, crit, critDmg, counter, notes,
           blocked: EG.sightBlocked(state, from, def) };
};

// A defender is flanked when an ally of the attacker stands opposite.
EG.flankedBy = function flankedBy(state, def, att) {
  const dx = Math.sign(att.x - def.x), dy = Math.sign(att.y - def.y);
  if (!dx && !dy) return false;
  return state.units.some((u) => u.hp > 0 && u.side === att.side && u !== att
    && u.x === def.x - dx && u.y === def.y - dy);
};
