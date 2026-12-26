// Candidate IDs refer to the 1-based data row of the frozen CSV, excluding its header.
const fs = require('node:fs');
const {Dex, Teams} = require('@pkmn/sim');
const {pack, formatid} = require('../oddities/teams.cjs');
const order = ['hp','atk','def','spa','spd','spe'];
const profiles = {
  fast: ['Timid',4,0,0,252,0,252], modest: ['Modest',252,0,4,252,0,0],
  jolly: ['Jolly',4,252,0,0,0,252], adamant: ['Adamant',252,252,0,0,4,0],
  offense: ['Adamant',4,252,0,0,0,252], special: ['Modest',4,0,0,252,0,252],
  wall: ['Bold',252,0,252,0,4,0], press: ['Impish',252,4,252,0,0,0],
  bulky: ['Bold',252,0,156,0,100,0], speed: ['Timid',252,0,4,0,0,252],
  scarf: ['Jolly',4,252,0,0,0,252], chill: ['Jolly',252,0,4,0,0,252],
};
function make(species,item,ability,teraType,profile,attacks,ivs={}) {
  const dex = Dex.species.get(species);
  const gender = dex.gender || (dex.genderRatio.M === 0 ? 'F' : 'M');
  const [nature,...spread] = Array.isArray(profile) ? profile : profiles[profile];
  const evs = Object.fromEntries(order.map((key,i)=>[key,spread[i]]));
  const moves = attacks.split(',').map(id=>{
    const m = Dex.moves.get(id);
    if (!m.exists) throw Error('Move ' + id);
    return m.name;
  });
  if (moves.length !== 4 || !dex.exists) throw Error('Set ' + species);
  const atk = ['Timid','Modest','Bold','Calm','Quiet'].includes(nature) ? 0 : 31;
  return {species,name:species,level:50,gender,item,ability,teraType,nature,moves,evs,
    ivs:{hp:31,atk,def:31,spa:31,spd:31,spe:31,...ivs}};
}

const partners = new Map(fs.readFileSync(__dirname + '/partners.txt','utf8').trim().split(/\r?\n/)
  .filter(l=>l && !l.startsWith('#')).map(l=>{
    const [name,ability,attacks] = l.split('|');
    return [name,{ability,attacks}];
  }));
const targets = {
  Rabsca: ['Sitrus Berry','Telepathy','Water','modest','revivalblessing,psychic,bugbuzz,earthpower'],
  Palossand: ['Weakness Policy','Water Compaction','Grass','modest','earthpower,shadowball,gigadrain,protect'],
  Dachsbun: ['Leftovers','Well-Baked Body','Fighting','press','bodypress,playrough,crunch,protect'],
  Mudsdale: ['Weakness Policy','Stamina','Steel','adamant','highhorsepower,bodypress,heavyslam,rockslide'],
  Archaludon: ['Assault Vest','Stamina','Fighting','modest','flashcannon,dragonpulse,bodypress,darkpulse'],
  Shiftry: ['Life Orb','Wind Rider','Dark','jolly','knockoff,leafblade,rockslide,suckerpunch'],
  Brambleghast: ['Life Orb','Wind Rider','Ghost','jolly','poltergeist,shadowsneak,powerwhip,protect'],
  Camerupt: ['Assault Vest','Anger Point','Water','adamant','rockslide,stompingtantrum,flareblitz,ironhead'],
  Crabominable: ['Assault Vest','Anger Point','Water','adamant','icehammer,drainpunch,rockslide,knockoff'],
  Krookodile: ['Clear Amulet','Anger Point','Water','jolly','rockslide,highhorsepower,knockoff,closecombat'],
  Primeape: ['Eviolite','Anger Point','Water','jolly','ragefist,drainpunch,icepunch,rockslide'],
  'Tauros-Paldea-Aqua': ['Clear Amulet','Anger Point','Water','jolly','rockslide,closecombat,aquajet,wavecrash'],
  'Tauros-Paldea-Blaze': ['Clear Amulet','Anger Point','Fire','jolly','rockslide,closecombat,flareblitz,highhorsepower'],
};
const singer = {
  Altaria: ['Cloud Nine','moonblast,dragonpulse'],
  Azumarill: ['Huge Power','playrough,liquidation','adamant'],
  Dewgong: ['Thick Fat','icebeam,icywind'],
  Gengar: ['Cursed Body','shadowball,sludgebomb','fast'],
  Honchkrow: ['Moxie','bravebird,nightslash','offense'],
  Jigglypuff: ['Friend Guard','dazzlinggleam,icywind','wall'],
  Lapras: ['Water Absorb','freezedry,muddywater'],
  Misdreavus: ['Levitate','shadowball,dazzlinggleam','fast'],
  Mismagius: ['Levitate','shadowball,dazzlinggleam','fast'],
  Murkrow: ['Prankster','foulplay,snarl','speed'],
  Politoed: ['Drizzle','weatherball,muddywater'],
  Primarina: ['Liquid Voice','hypervoice,moonblast'],
  Wigglytuff: ['Competitive','dazzlinggleam,hypervoice'],
};
function sing(name) {
  const [ability,attacks,profile='modest'] = singer[name];
  return make(name,Dex.species.get(name).nfe ? 'Eviolite' : 'Focus Sash',ability,'Ghost',profile,attacks + ',perishsong,protect');
}
const soundproof = {
  'Kommo-o': ['Throat Spray','special','clangingscales,aurasphere,flamethrower'],
  Abomasnow: ['Life Orb','modest','icebeam,energyball,earthpower'],
  Shieldon: ['Leftovers','press','rockslide,ironhead,heavyslam'],
  Bastiodon: ['Leftovers','press','bodypress,rockslide,heavyslam'],
  Electrode: ['Covert Cloak','fast','electroweb,thunderbolt,foulplay'],
  'Electrode-Hisui': ['Covert Cloak','fast','electroweb,thunderbolt,energyball'],
};
function sound(name) {
  const [item,profile,attacks] = soundproof[name];
  return make(name,item,'Soundproof','Steel',profile,attacks + ',protect');
}
function goth() {
  return make('Gothitelle','Sitrus Berry','Shadow Tag','Dark','bulky','fakeout,psychic,protect,thunderbolt');
}
const triggers = {
  'boom-revive':'explosion', 'boom-ghost':'explosion', 'soundproof-song':'perishsong',
  'crit-rage':'frostbreath', 'plume-bread':'lavaplume', 'wind-turbine':'petalblizzard',
  'beat-stamina':'beatup', 'seeds-stamina':'bulletseed', 'jet-sand':'aquajet',
};
function partner(left,trigger) {
  const {ability,attacks} = partners.get(left);
  const {baseStats:{spe}, types} = Dex.species.get(left);
  const special = attacks.split(',').filter(id=>Dex.moves.get(id).category === 'Special').length >= 2;
  let item = 'Covert Cloak', tera = types[0];
  let profile = special ? (spe >= 75 ? 'fast' : 'modest') : (spe >= 75 ? 'jolly' : 'adamant');
  let ivs = {};
  if (trigger === 'explosion') {
    item = spe >= 100 && left !== 'Minior' ? 'Normal Gem' : 'Choice Scarf';
    tera = 'Normal';
    profile = 'offense';
  }
  if (trigger === 'bulletseed' || trigger === 'beatup') {
    if (trigger === 'bulletseed' && ability !== 'Skill Link') item = 'Loaded Dice';
    profile = special ? 'fast' : 'chill';
    ivs.atk = 0;
  }
  if (trigger === 'frostbreath') {
    item = left === 'Beartic' ? 'Choice Scarf' : 'Wide Lens';
    profile = left === 'Beartic' ? 'scarf' : 'chill';
    ivs.spa = 0;
  }
  if (trigger === 'petalblizzard') {
    profile = 'offense';
    item = spe < 100 ? 'Choice Scarf' : 'Miracle Seed';
  }
  if (trigger === 'aquajet' && left === 'Azumarill') ivs.atk = 0;
  return make(left,item,ability,tera,profile,trigger + ',' + attacks,ivs);
}
function build({family,left,right}) {
  const trigger = triggers[family];
  if (!trigger) throw Error('Unknown family ' + family);
  let a, b, back, tera = -1;
  if (trigger === 'perishsong') {
    a = sound(left);
    b = sing(right);
    back = [goth(),sound(left === 'Kommo-o' ? 'Electrode-Hisui' : 'Kommo-o')];
  } else {
    a = partner(left,trigger);
    b = family === 'boom-ghost' ? sing(right) : make(right,...targets[right]);
    if (trigger === 'explosion') tera = 0;
    if (['lavaplume','frostbreath'].includes(trigger) || right === 'Archaludon') tera = 1;
    if (right === 'Mudsdale' && trigger === 'beatup') b.item = 'Assault Vest';
    back = [family === 'boom-ghost' ? goth() : sing('Gengar'),sound('Kommo-o')];
  }
  return {team:[a,b,...back],trigger,tera};
}
function catalog() {
  const [h,...rows] = fs.readFileSync(__dirname + '/../oddities/candidates.csv','utf8').trim().split(/\r?\n/);
  const keys = h.split(',');
  const data = rows.map((r,i)=>({id:'S' + String(i+1).padStart(3,'0'),
    ...Object.fromEntries(r.split(',').map((v,j)=>[keys[j],v]))}));
  const pair = r=>r.left + '/' + r.right;
  const tested = new Set(['Maushold/Archaludon',...data.filter(r=>r.plan).map(pair)]);
  return data.filter(r=>!tested.has(pair(r))).map(row=>{
    const gaps = Number(!row.rightGivenLeft) + Number(!row.leftGivenRight);
    return {...row,gaps};
  });
}
function prepare(row,factory=build) {
  const plan = {...row,...factory(row)};
  plan.packed = pack(structuredClone(plan.team));
  return plan;
}
function paste(team) {
  return Teams.export(team.map(s=>({...s,name:s.species}))).replace(/ +$/gm,'').trim();
}
module.exports = {formatid,pack,make,partner,partners,sound,sing,goth,targets,catalog,build,prepare,paste};
if (require.main === module) {
  const arg = process.argv[2];
  const rows = catalog().filter(r=>!arg || r.id === arg);
  if (!rows.length) throw Error('No such plan ' + arg);
  const errors = new Set();
  for (const r of rows) {
    try {
      const {team} = prepare(r);
      if (arg) console.log(paste(team));
    } catch (e) { errors.add(e.message); }
  }
  if (errors.size) throw Error([...errors].join('\n'));
  if (!arg) console.log('Validated ' + rows.length + ' fours in ' + formatid);
}
