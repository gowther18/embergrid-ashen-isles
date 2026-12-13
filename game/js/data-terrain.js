// Terrain table for Embergrid: nine tile kinds, each with a move cost,
// cover value and a plain-words effect the forecast panel can quote.
'use strict';
const EG = window.EG = window.EG || {};

EG.TERRAIN = {
  '.': { key: 'plain',  name: 'Ashen Plain',   cost: 1, cover: 0,  evade: 0,
         blurb: 'Open ground. No cover, easy walking.' },
  'F': { key: 'forest', name: 'Emberwood',     cost: 2, cover: 2,  evade: 20,
         blurb: 'Burning pines: +20 evade, -2 damage taken, slow to cross.' },
  '^': { key: 'high',   name: 'High Ground',   cost: 2, cover: 1,  evade: 10,
         blurb: 'Raised rock: +10 hit and +1 range for ranged attacks.' },
  '~': { key: 'water',  name: 'Shallow Water', cost: 3, cover: 0,  evade: 0,
         blurb: 'Cold shallows: costly to wade, leaves a unit soaked.' },
  'L': { key: 'lava',   name: 'Ember Vent',    cost: 2, cover: 0,  evade: 0,
         blurb: 'Open vent: 6 burn damage at the end of a turn spent here.' },
  'R': { key: 'rubble', name: 'Rubble',        cost: 2, cover: 1,  evade: 10,
         blurb: 'Broken masonry: +10 evade, -1 damage taken.' },
  '=': { key: 'bridge', name: 'Plank Bridge',  cost: 1, cover: 0,  evade: 0,
         blurb: 'Dry planks over water or vents. No cover at all.' },
  'B': { key: 'beacon', name: 'Beacon Tile',   cost: 1, cover: 1,  evade: 0,
         blurb: 'A lit beacon heals its keeper for 4 each round.' },
  '#': { key: 'wall',   name: 'Basalt Wall',   cost: 99, cover: 0, evade: 0,
         blurb: 'Solid basalt. Blocks movement and ranged sight lines.' },
};

// Four island palettes; every mission picks one so the campaign changes mood.
EG.BIOMES = {
  shore:   { label: 'Ashen Shore',    plain: '#8a7a5c', plainAlt: '#7d6e52',
             forest: '#4c5b3a', high: '#9a8a6d', water: '#2e6f79',
             lava: '#c1441e', rubble: '#6e6257', bridge: '#8a613c',
             beacon: '#7a6a4a', wall: '#4a4238', sky: '#241a12' },
  emberwood:{ label: 'Emberwood',     plain: '#5d5a3c', plainAlt: '#534f34',
             forest: '#33502e', high: '#7d7350', water: '#2a5f6b',
             lava: '#d1541f', rubble: '#655a4a', bridge: '#7d5836',
             beacon: '#6d6046', wall: '#40392e', sky: '#1c150e' },
  foundry: { label: 'Sunken Foundry', plain: '#5c5650', plainAlt: '#524c47',
             forest: '#4a4a3a', high: '#77695c', water: '#33565e',
             lava: '#e05a1a', rubble: '#6b5f52', bridge: '#6e5638',
             beacon: '#6a5c44', wall: '#38322c', sky: '#191210' },
  spire:   { label: 'Skybreak Spire', plain: '#6a6280', plainAlt: '#5f5874',
             forest: '#44503f', high: '#8a80a4', water: '#3a6a86',
             lava: '#d1541f', rubble: '#6a6070', bridge: '#7d6a4a',
             beacon: '#7a6c8c', wall: '#453e55', sky: '#171224' },
};

EG.terrainAt = function terrainAt(state, x, y) {
  if (y < 0 || y >= state.map.length) return EG.TERRAIN['#'];
  const row = state.map[y];
  if (x < 0 || x >= row.length) return EG.TERRAIN['#'];
  return EG.TERRAIN[row[x]] || EG.TERRAIN['.'];
};
