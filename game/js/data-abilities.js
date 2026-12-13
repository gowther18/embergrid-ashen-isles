// Sixteen active abilities (two per warden class) and the six status
// effects they trade in. Ability two of each class unlocks at level 3.
'use strict';

EG.STATUS = {
  burn:     { name: 'Burning',  letter: 'B', color: '#ff7a33',
              text: 'Takes 3 damage at the start of its turn.' },
  soaked:   { name: 'Soaked',   letter: 'S', color: '#4ca8c9',
              text: 'Lightning hits it 50% harder.' },
  marked:   { name: 'Marked',   letter: 'M', color: '#ffd94c',
              text: 'Takes +3 damage from every warden hit.' },
  stunned:  { name: 'Stunned',  letter: 'Z', color: '#e8e8f0',
              text: 'Skips its next activation entirely.' },
  shielded: { name: 'Shielded', letter: 'D', color: '#9ad17d',
              text: 'A ward absorbs the next 8 damage.' },
  hasted:   { name: 'Hasted',   letter: 'H', color: '#b48ce0',
              text: '+2 movement while it lasts.' },
};

// kind: strike (one foe), blast (plus-shaped area), heal (one ally),
// self (no target), chain (jumps to nearby foes), veil (smoke tiles).
EG.ABILITIES = {
  emberMark:    { name: 'Ember Mark', cls: 'lanternblade', slot: 1, cd: 2,
    kind: 'strike', rngMin: 1, rngMax: 2, power: 0.7, status: 'marked',
    text: 'Tag a foe: it takes +3 from every warden hit for 2 rounds.' },
  dawnArc:      { name: 'Dawn Arc', cls: 'lanternblade', slot: 2, cd: 3,
    kind: 'blast', rngMin: 1, rngMax: 1, power: 0.9,
    text: 'A burning sweep that hits every foe beside the target tile.' },
  pinningShot:  { name: 'Pinning Shot', cls: 'tidearcher', slot: 1, cd: 3,
    kind: 'strike', rngMin: 2, rngMax: 3, power: 0.8, status: 'stunned',
    text: 'Pin a foe to the ground: it skips its next activation.' },
  sparkRain:    { name: 'Rain of Sparks', cls: 'tidearcher', slot: 2, cd: 3,
    kind: 'blast', rngMin: 2, rngMax: 3, power: 0.8, status: 'burn',
    text: 'Arrows burst overhead, burning a cross of tiles.' },
  aegisWall:    { name: 'Aegis Wall', cls: 'bulwark', slot: 1, cd: 3,
    kind: 'self', rngMin: 0, rngMax: 0, power: 0, status: 'shielded',
    text: 'Ward yourself and adjacent allies: absorb 8 damage each.' },
  shieldSlam:   { name: 'Shield Slam', cls: 'bulwark', slot: 2, cd: 2,
    kind: 'strike', rngMin: 1, rngMax: 1, power: 0.8, push: 2,
    status: 'stunned', text: 'Shove a foe two tiles; stuns if it hits a wall.' },
  cinderNova:   { name: 'Cinder Nova', cls: 'cindermage', slot: 1, cd: 3,
    kind: 'blast', rngMin: 1, rngMax: 2, power: 1.0, status: 'burn',
    text: 'A cross of fire that leaves every foe in it burning.' },
  smokeVeil:    { name: 'Smoke Veil', cls: 'cindermage', slot: 2, cd: 3,
    kind: 'veil', rngMin: 1, rngMax: 3, power: 0,
    text: 'Fill a cross of tiles with smoke that blocks ranged sight.' },
  lanternMend:  { name: 'Lantern Mend', cls: 'mistmender', slot: 1, cd: 2,
    kind: 'heal', rngMin: 0, rngMax: 3, power: 14,
    text: 'Restore 14 HP to an ally and cleanse burn and stun.' },
  tideBlessing: { name: 'Tide Blessing', cls: 'mistmender', slot: 2, cd: 3,
    kind: 'heal', rngMin: 0, rngMax: 3, power: 6, status: 'hasted',
    text: 'Heal 6, grant haste and a shield to an ally.' },
  slipstream:   { name: 'Slipstream', cls: 'galerunner', slot: 1, cd: 3,
    kind: 'self', rngMin: 0, rngMax: 0, power: 0, status: 'hasted',
    text: 'Move again this activation with +2 movement.' },
  twinFangs:    { name: 'Twin Fangs', cls: 'galerunner', slot: 2, cd: 3,
    kind: 'strike', rngMin: 1, rngMax: 1, power: 0.75, hits: 2,
    text: 'Two quick dagger strikes on one foe.' },
  faultPush:    { name: 'Fault Push', cls: 'stonecaller', slot: 1, cd: 2,
    kind: 'strike', rngMin: 1, rngMax: 2, power: 0.8, push: 2,
    text: 'The ground heaves: shove a foe two tiles, into hazards if able.' },
  stoneSkin:    { name: 'Stone Skin', cls: 'stonecaller', slot: 2, cd: 3,
    kind: 'self', rngMin: 0, rngMax: 0, power: 0, status: 'shielded',
    text: 'Rock plates absorb 8 damage and steady your footing.' },
  chainArc:     { name: 'Chain Arc', cls: 'stormherald', slot: 1, cd: 3,
    kind: 'chain', rngMin: 1, rngMax: 3, power: 0.9,
    text: 'Lightning leaps from the target to two foes near it.' },
  stormcall:    { name: 'Stormcall', cls: 'stormherald', slot: 2, cd: 3,
    kind: 'blast', rngMin: 1, rngMax: 3, power: 0.9, status: 'soaked',
    text: 'A drenching squall: area damage and everyone ends soaked.' },
};

EG.abilitiesOf = function abilitiesOf(cls, level) {
  return Object.keys(EG.ABILITIES)
    .filter((k) => EG.ABILITIES[k].cls === cls)
    .filter((k) => EG.ABILITIES[k].slot === 1 || level >= 3)
    .map((k) => ({ key: k, def: EG.ABILITIES[k] }));
};
