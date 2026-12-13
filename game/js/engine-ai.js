// Enemy AI: every ashbound scores each tile it can reach against each
// warden it could hit from there, then takes the best trade it can find.
// Healers mend, bosses splash clustered wardens, nobody walks into lava
// for free.
'use strict';

EG.planEnemyTurn = function planEnemyTurn(state, unit) {
  const reach = EG.reachableTiles(state, unit);
  const wardens = state.units.filter((u) => u.hp > 0 && u.side === 'warden');
  const allies = state.units.filter((u) => u.hp > 0 && u.side === 'ash'
    && u !== unit);

  if (unit.healer) {
    const hurt = allies.filter((u) => u.hp < u.maxhp * 0.7)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (hurt) {
      const spot = EG.bestTileNear(state, unit, reach, hurt, 2);
      if (spot) return { path: EG.pathTo(reach, spot.x, spot.y),
                         heal: hurt };
    }
  }

  let best = null;
  for (const node of reach.values()) {
    const occ = EG.unitAt(state, node.x, node.y);
    if (occ && occ !== unit) continue;
    const terr = EG.terrainAt(state, node.x, node.y);
    let tileScore = 0;
    if (terr.key === 'lava') tileScore -= 14;
    if (terr.cover) tileScore += terr.cover * 1.5;
    if (terr.evade) tileScore += terr.evade * 0.08;
    for (const target of wardens) {
      const d = Math.abs(target.x - node.x) + Math.abs(target.y - node.y);
      const rng = EG.effectiveRange(state, unit, node);
      if (d < rng.lo || d > rng.hi) continue;
      if (EG.sightBlocked(state, node, target)) continue;
      const f = EG.forecast(state, unit, target, { from: node });
      let score = tileScore + f.dmg * f.hit / 100;
      if (f.dmg >= target.hp) score += 26;               // secure a KO
      if (target.cls === 'mistmender') score += 4;       // hunt the healer
      if (target.hp < target.maxhp * 0.4) score += 5;    // finish the weak
      if (f.counter) score -= f.counter.dmg * f.counter.hit / 100 * 0.7;
      if (unit.splash) {
        const near = wardens.filter((w) => EG.dist(w, target) <= 1).length;
        if (near >= 2) score += 9 * (near - 1);          // boss area value
      }
      if (!best || score > best.score) {
        best = { score, x: node.x, y: node.y, target };
      }
    }
  }
  if (best) {
    return { path: EG.pathTo(reach, best.x, best.y), target: best.target };
  }
  // No shot anywhere: close on the nearest warden, preferring cover.
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -1e9;
  for (const node of reach.values()) {
    const occ = EG.unitAt(state, node.x, node.y);
    if (occ && occ !== unit) continue;
    const nearest = Math.min(...wardens.map((w) =>
      Math.abs(w.x - node.x) + Math.abs(w.y - node.y)));
    const terr = EG.terrainAt(state, node.x, node.y);
    let score = -nearest * 3 + (terr.cover || 0) * 2;
    if (terr.key === 'lava') score -= 14;
    if (score > bestScore) { bestScore = score; bestTile = node; }
  }
  return { path: EG.pathTo(reach, bestTile.x, bestTile.y), target: null };
};

EG.bestTileNear = function bestTileNear(state, unit, reach, ally, maxDist) {
  let best = null, bestCost = 1e9;
  for (const node of reach.values()) {
    const occ = EG.unitAt(state, node.x, node.y);
    if (occ && occ !== unit) continue;
    const d = Math.abs(ally.x - node.x) + Math.abs(ally.y - node.y);
    if (d <= maxDist && node.cost < bestCost) {
      best = node; bestCost = node.cost;
    }
  }
  return best;
};
