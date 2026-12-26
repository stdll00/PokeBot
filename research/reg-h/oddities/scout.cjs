// Filter candidates using both directions of the historical teammate table.
// Only screen species observed on this ladder. Full fours are validated in teams.cjs.
const fs = require('node:fs');
const {Dex} = require('@pkmn/sim');
const {plans} = require('./teams.cjs');
const {pokemon, battles} = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (battles !== 554433 || !pokemon) throw Error('Expected December 2024 Reg H data');
const pool = Object.keys(pokemon).map(name => {
  const s = Dex.species.get(name);
  const moves = new Set();
  for (const {learnset} of Dex.species.getFullLearnset(s.id)) {
    for (const [id,sources] of Object.entries(learnset)) {
      if (sources.some(source=>source.startsWith('9'))) moves.add(id);
    }
  }
  return {name,s,moves,abilities:Object.values(s.abilities)};
});
const has = (m,a) => p => (!m || p.moves.has(m)) && (!a || p.abilities.includes(a));
const families = [
  ['boom-revive',has('explosion'),has('revivalblessing','Telepathy')],
  ['galvanize-revive',has('explosion','Galvanize'),has('revivalblessing','Volt Absorb')],
  ['galvanize-receiver',has('explosion','Galvanize'),has('doubleedge','Receiver')],
  ['boom-ghost',has('explosion'),p=>p.s.types.includes('Ghost') && p.moves.has('perishsong')],
  ['soundproof-song',has(null,'Soundproof'),has('perishsong')],
  ['surf-charge',has('surf','Volt Absorb'),has('paraboliccharge','Electromorphosis')],
  ['jet-sand',has('aquajet'),has(null,'Water Compaction')],
  ['seeds-stamina',has('bulletseed'),has(null,'Stamina')],
  ['plume-bread',has('lavaplume'),has('bodypress','Well-Baked Body')],
  ['crit-rage',has('frostbreath'),has(null,'Anger Point')],
  ['wind-turbine',has('petalblizzard'),has(null,'Wind Rider')],
  ['beat-stamina',has('beatup'),has('bodypress','Stamina')],
];
const focus = new Map(plans.map(p=>[p.team.slice(0,2).map(t=>t.species).join('/'),p.id]));
const seen = new Set();
console.log('family,left,right,leftCount,rightCount,rightGivenLeft,leftGivenRight,frequency,plan');
for (const [family,source,target] of families) {
  for (const {name:a} of pool.filter(source)) for (const {name:b} of pool.filter(target)) {
    if (a === b) continue;
    const left = pokemon[a], right = pokemon[b];
    const x = left.teammates[b], y = right.teammates[a];
    const enough = Math.min(left.count,right.count) >= 500;
    const peak = Math.max(x??0,y??0);
    const frequency = peak >= 0.05 ? 'familiar' : !enough || x == null || y == null ? 'unknown' : 'rare';
    const pair = focus.get(a+'/'+b);
    const id = pair === 'count' && family !== 'soundproof-song' ? '' : pair || '';
    if (id) seen.add(id);
    console.log([family,a,b,left.count,right.count,x,y,frequency,id].join(','));
  }
}
for (const p of plans) if (!seen.has(p.id)) throw Error('Missing pair ' + p.id);
