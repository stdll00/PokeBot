const {Teams, TeamValidator} = require('@pkmn/sim');
const formatid = 'gen9vgc2024regh';
const validator = TeamValidator.get(formatid);

// HP / Atk / Def / SpA / SpD / Spe. A trailing zero for Atk IV limits ally damage.
const sets = {
  golem: ['Golem-Alola','Choice Scarf','Galvanize','Electric','Jolly',[4,252,0,0,0,252],
    'Explosion,Double-Edge,High Horsepower,Rock Slide'],
  receiver: ['Passimian','Life Orb','Receiver','Ground','Adamant',[252,252,0,0,4,0],
    'Double-Edge,Quick Attack,Close Combat,Knock Off'],
  mouse: ['Pawmot','Covert Cloak','Volt Absorb','Fighting','Adamant',[252,252,0,0,4,0],
    'Revival Blessing,Close Combat,Ice Punch,Thunder Punch'],
  tree: ['Shiftry','Choice Scarf','Wind Rider','Normal','Adamant',[4,252,0,0,0,252],
    'Explosion,Leaf Blade,Knock Off,Rock Slide'],
  meta: ['Metagross','Choice Scarf','Clear Body','Normal','Adamant',[4,252,0,0,0,252],
    'Explosion,Iron Head,Psychic Fangs,Stomping Tantrum'],
  bug: ['Rabsca','Sitrus Berry','Telepathy','Water','Modest',[252,0,4,252,0,0],
    'Revival Blessing,Psychic,Bug Buzz,Earth Power',0],
  bell: ['Bellibolt','Weakness Policy','Electromorphosis','Ground','Modest',[252,0,4,252,0,0],
    'Parabolic Charge,Thunderbolt,Muddy Water,Weather Ball',0],
  lamp: ['Lanturn','Covert Cloak','Volt Absorb','Grass','Careful',[4,0,252,0,252,0],
    'Surf,Ice Beam,Scald,Thunderbolt',0],
  seal: ['Dewgong','Covert Cloak','Thick Fat','Ghost','Bold',[252,0,164,0,92,0],
    'Aqua Jet,Perish Song,Ice Beam,Protect',0],
  sand: ['Palossand','Weakness Policy','Water Compaction','Grass','Modest',[252,0,4,252,0,0],
    'Earth Power,Shadow Ball,Giga Drain,Protect',0],
  ball: ['Electrode-Hisui','Covert Cloak','Soundproof','Ghost','Timid',[4,0,0,252,0,252],
    'Electroweb,Thunderbolt,Energy Ball,Protect',0],
  seed: ['Electrode-Hisui','Loaded Dice','Soundproof','Ghost','Timid',[4,0,0,252,0,252],
    'Bullet Seed,Thunderbolt,Energy Ball,Electroweb',0],
  horse: ['Mudsdale','Weakness Policy','Stamina','Steel','Adamant',[252,252,0,0,4,0],
    'High Horsepower,Body Press,Heavy Slam,Protect'],
  fox: ['Flareon','Covert Cloak','Flash Fire','Fire','Modest',[4,0,0,252,0,252],
    'Lava Plume,Flamethrower,Shadow Ball,Hyper Voice',0],
  dog: ['Dachsbun','Leftovers','Well-Baked Body','Fighting','Impish',[252,4,252,0,0,0],
    'Body Press,Play Rough,Crunch,Protect'],
  shadow: ['Gothitelle','Sitrus Berry','Shadow Tag','Dark','Bold',[252,0,156,0,100,0],
    'Fake Out,Psychic,Protect,Thunderbolt'],
  ghost: ['Gengar','Focus Sash','Cursed Body','Ghost','Timid',[4,0,0,252,0,252],
    'Shadow Ball,Sludge Bomb,Perish Song,Protect',0],
  dragon: ['Kommo-o','Throat Spray','Soundproof','Steel','Modest',[4,0,0,252,0,252],
    'Clanging Scales,Aura Sphere,Flamethrower,Protect',0],
};

function makeSet([species,item,ability,teraType,nature,spread,moves,atk = 31]) {
  const evs = Object.fromEntries(['hp','atk','def','spa','spd','spe'].map((k,i)=>[k,spread[i]]));
  return {species,name:species,item,ability,teraType,nature,level:50,evs,
    ivs:{hp:31,atk,def:31,spa:31,spd:31,spe:31},moves:moves.split(',')};
}
function pack(team) {
  const errors = validator.validateTeam(team);
  if (errors) throw Error(errors.join('\n'));
  return Teams.pack(team);
}
const entries = [
  ['relay','golem','receiver','relay'],
  ['battery','golem','mouse','revive'],
  ['leaves','tree','bug','revive'],
  ['steel','meta','bug','revive'],
  ['tide','lamp','bell','repeat','surf'],
  ['castle','seal','sand','repeat','aquajet -2'],
  ['seeds','seed','horse','repeat','bulletseed -2'],
  ['oven','fox','dog','repeat','lavaplume'],
  ['count','ball','ghost','trap'],
  ['finale','tree','ghost','blast'],
];
const plans = entries.map(([id,left,right,kind,trigger]) => {
  const back = kind === 'trap' ? 'shadow' : kind === 'blast' ? 'seal' : 'ghost';
  const team = [left,right,back,'dragon'].map(key=>makeSet(sets[key]));
  return {id,kind,trigger,team,packed:pack(team)};
});
const pivotTeam = structuredClone(plans.find(p=>p.id==='count').team);
pivotTeam[0].moves[2] = 'Volt Switch';
const pivot = {id:'pivot',team:pivotTeam,packed:pack(pivotTeam)};
module.exports = {formatid, plans, pack, pivot};
if (require.main === module) {
  const six = {id:'six',team:['tree','bug','lamp','bell','ghost','dragon'].map(k=>makeSet(sets[k]))};
  pack(six.team);
  const choices = [...plans,pivot,six];
  const plan = choices.find(p=>p.id === process.argv[2]);
  if (plan) {
    const team = plan.team.map(set=>({...set,name:set.species,gender:''}));
    console.log(Teams.export(team).replace(/ +$/gm,'').trim());
  }
  else console.log(choices.map(p=>p.id + ' ' + p.team.map(s=>s.species).join(' / ')).join('\n'));
}
