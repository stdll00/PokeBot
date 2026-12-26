// Expand the grid using Gen 9 moves, including sets outside the usage table.
const fs = require('node:fs');
const {Dex} = require('@pkmn/sim');
const {make,sing,sound,partners,targets} = require('./catalog.cjs');
const {csv,loadCSV} = require('./stats.cjs');
const extra = fs.readFileSync(__dirname+'/extensions.txt','utf8').trim().split(/\r?\n/)
  .filter(l=>l && !l.startsWith('#')).map(l=>l.split('|'));
const sources = new Map([...partners,...extra.map(([n,ability,attacks])=>[n,{ability,attacks}])]);
const dark = ['Armarouge','Polteageist','Sinistea','Ceruledge','Dudunsparce','Dunsparce'];
const fighting = ['Arcanine','Lucario','Gallade'];
const last = ['Basculegion','Basculegion-F','Houndstone'];
const rage = ['Annihilape','Primeape'];
const crit = ['Tauros-Paldea-Aqua','Tauros-Paldea-Blaze','Krookodile','Primeape','Crabominable','Camerupt'];
const families = [
  ['salac','fling',dark.concat(fighting),110],
  ['beat-armor','beatup',dark],
  ['beat-justice','beatup',fighting],
  ['swing','brutalswing',dark.concat(fighting)],
  ['sneak','shadowsneak',dark.slice(0,4)],
  ['beat-fist','beatup',rage],
  ['pin-fist','pinmissile',rage],
  ['rock-fist','rockblast',rage,80],
  ['seed-fist','bulletseed',rage,80],
  ['ice-fist','iciclespear',rage,80],
  ['jet-steam','aquajet',['Coalossal']],
  ['surf-steam','surf',['Coalossal'],60],
  ['stars','watershuriken',['Coalossal','Palossand','Mudsdale','Annihilape']],
  ['surf-drain','surf',['Gastrodon','Tatsugiri'],60],
  ['surf-sand','surf',['Palossand'],60],
  ['ground-charge','bulldoze',['Bellibolt','Armarouge','Ceruledge'],80],
  ['surf-charge','surf',['Bellibolt'],78],
  ['wind-charge','petalblizzard',['Kilowattrel']],
  ['fire-ice','lavaplume',['Baxcalibur']],
  ['surge','discharge',['Electivire','Raichu']],
  ['petal-sap','petalblizzard',['Goodra-Hisui','Wyrdeer','Azumarill']],
  ['flower-rage','flowertrick',crit],
  ['boom-last','explosion',last],
  ['boom-pawmot','explosion',['Pawmot']],
];
function list(pokemon) {
  const all = [];
  const old = new Set(loadCSV(__dirname+'/../oddities/candidates.csv').map(r=>r.left+'/'+r.right));
  const moves = new Map([...sources.keys()].map(n=>[n,new Set(Dex.species.getFullLearnset(Dex.species.get(n).id)
    .flatMap(({learnset})=>Object.keys(learnset).filter(m=>learnset[m].some(s=>s.startsWith('9')))))]));
  for (const [family,trigger,targets,minSpeed=0] of families) {
    for (const left of [...sources.keys()].sort()) {
      if (left !== 'Smeargle' && !moves.get(left).has(trigger)) continue;
      const dex = Dex.species.get(left);
      if (dex.baseStats.spe < minSpeed || (trigger!=='flowertrick' && sources.get(left).attacks.split(',').includes(trigger))) continue;
      for (const right of targets) {
        if (dex.baseSpecies === Dex.species.get(right).baseSpecies || old.has(left+'/'+right)) continue;
        if (left==='Maushold' && right==='Annihilape') continue;
        const a = pokemon[left], b = pokemon[right];
        const x = a?.teammates[right], y = b?.teammates[left];
        const gaps = Number(x == null) + Number(y == null);
        const frequency = Math.max(x??0,y??0)>=.05 ? 'familiar' : gaps || a.count<500 || b.count<500 ? 'unknown' : 'rare';
        all.push({id:'E'+String(all.length+1).padStart(3,'0'),family,trigger,left,right,
          leftCount:a?.count??'',rightCount:b?.count??'',rightGivenLeft:x??'',leftGivenRight:y??'',gaps,frequency});
      }
    }
  }
  return all;
}
const recipients = {
  ...targets,
  Armarouge:['Weakness Policy','Weak Armor','Psychic','special','storedpower,heatwave,armorcannon,aurasphere'],
  Ceruledge:['Weakness Policy','Weak Armor','Ghost','offense','bitterblade,shadowsneak,shadowclaw,closecombat'],
  Polteageist:['Weakness Policy','Weak Armor','Psychic','special','storedpower,shadowball,gigadrain,protect'],
  Sinistea:['Weakness Policy','Weak Armor','Psychic','special','storedpower,shadowball,gigadrain,protect'],
  Dudunsparce:['Weakness Policy','Rattled','Psychic','special','storedpower,hypervoice,flamethrower,shadowball'],
  Dunsparce:['Weakness Policy','Rattled','Psychic','special','storedpower,hypervoice,flamethrower,shadowball'],
  Arcanine:['Clear Amulet','Justified','Normal','jolly','extremespeed,flareblitz,closecombat,crunch'],
  Lucario:['Clear Amulet','Justified','Normal','jolly','extremespeed,closecombat,rockslide,meteormash'],
  Gallade:['Clear Amulet','Justified','Fighting','jolly','psychocut,sacredsword,leafblade,rockslide'],
  Annihilape:['Sitrus Berry','Defiant','Ghost','jolly','ragefist,drainpunch,closecombat,icepunch'],
  Primeape:['Eviolite','Defiant','Ghost','jolly','ragefist,drainpunch,closecombat,icepunch'],
  Coalossal:['Weakness Policy','Steam Engine','Fire','special','heatwave,powergem,earthpower,flamethrower'],
  Gastrodon:['Leftovers','Storm Drain','Water','modest','muddywater,earthpower,icebeam,protect'],
  Tatsugiri:['Life Orb','Storm Drain','Water','fast','muddywater,dracometeor,icywind,dragonpulse'],
  Bellibolt:['Weakness Policy','Electromorphosis','Ground','modest','paraboliccharge,thunderbolt,muddywater,weatherball'],
  Kilowattrel:['Weakness Policy','Wind Power','Water','fast','discharge,thunderbolt,airslash,hurricane'],
  Baxcalibur:['Weakness Policy','Thermal Exchange','Steel','offense','iciclecrash,iceshard,glaiverush,highhorsepower'],
  Electivire:['Life Orb','Motor Drive','Ground','offense','wildcharge,icepunch,rockslide,lowkick'],
  Raichu:['Life Orb','Lightning Rod','Electric','fast','thunderbolt,grassknot,voltswitch,alluringvoice'],
  'Goodra-Hisui':['Assault Vest','Sap Sipper','Steel','adamant','heavyslam,ironhead,stompingtantrum,rockslide'],
  Wyrdeer:['Life Orb','Sap Sipper','Normal','adamant','doubleedge,psyshieldbash,highhorsepower,throatchop'],
  Azumarill:['Life Orb','Sap Sipper','Water','adamant','aquajet,liquidation,playrough,icespinner'],
  Basculegion:['Life Orb','Adaptability','Ghost','jolly','lastrespects,wavecrash,aquajet,crunch'],
  'Basculegion-F':['Life Orb','Adaptability','Ghost','jolly','lastrespects,wavecrash,aquajet,crunch'],
  Houndstone:['Life Orb','Fluffy','Ghost','adamant','lastrespects,playrough,shadowsneak,bodypress'],
  Pawmot:['Covert Cloak','Volt Absorb','Ghost',['Brave',252,252,0,0,4,0],'revivalblessing,closecombat,icepunch,thunderpunch',{spe:0}],
};
function source(left,trigger,family) {
  const {ability,attacks}=sources.get(left);
  const {types,baseStats:{spe}}=Dex.species.get(left);
  const special=attacks.split(',').filter(id=>Dex.moves.get(id).category==='Special').length>=2;
  let profile=special?'fast':'jolly', item='Covert Cloak', tera=types[0], ivs={};
  if (trigger==='explosion') {
    tera='Normal';
    item=spe>=100 && left!=='Minior'?'Normal Gem':'Choice Scarf';
    if (family==='boom-pawmot' && spe>=65) item='Normal Gem';
    profile='offense';
  } else if (['petalblizzard','lavaplume','discharge'].includes(trigger)) {
    profile=trigger==='petalblizzard'?'offense':'special';
    if (spe<80) item='Choice Scarf';
  } else if (trigger==='flowertrick') {
    profile='chill'; ivs.atk=0;
  } else if (trigger==='watershuriken') {
    profile='chill'; ivs.spa=0;
  } else if (trigger==='surf') {
    if (family==='surf-steam' || family==='surf-sand' || family==='surf-charge') {
      profile=special?'speed':'jolly';
      ivs.spa=0;
    }
  } else {
    if (trigger==='fling') item='Salac Berry';
    if (['rockblast','pinmissile','bulletseed','iciclespear'].includes(trigger) && ability!=='Skill Link') item='Loaded Dice';
    if (trigger==='bulldoze' && spe<100) item='Choice Scarf';
    if (!special) profile='chill';
    ivs.atk=0;
  }
  const other = trigger==='flowertrick' ? attacks.replace('flowertrick','playrough') : attacks;
  return make(left,item,ability,tera,profile,trigger+','+other,ivs);
}
function extend({family,trigger,left,right}) {
  const a=source(left,trigger,family);
  const b=make(right,...(family==='flower-rage'?targets[right]:recipients[right]));
  let tera=1;
  if (family==='boom-last') tera=0;
  if (['surf-sand','surge'].includes(family) || (family==='stars'&&right!=='Coalossal')) tera=-1;
  if (family==='ground-charge') {
    tera=-1;
    if (right==='Bellibolt') b.teraType='Electric';
  }
  if (family==='flower-rage') b.teraType='Steel';
  if (a.item===b.item) a.item='Safety Goggles';
  const bench=[sing('Gengar'),sound('Kommo-o')];
  return {trigger,team:[a,b,...bench],tera};
}
function extensions() {
  return loadCSV(__dirname+'/extensions.csv').map(r=>({...r,gaps:+r.gaps}));
}
module.exports = {extensions,extend,sources,recipients,source,list};
if (require.main===module) {
  const {prepare,paste}=require('./catalog.cjs');
  const arg=process.argv[2];
  if (arg?.endsWith('.json')) {
    const {pokemon,battles}=JSON.parse(fs.readFileSync(arg,'utf8'));
    if (battles!==554433) throw Error('Expected December 2024 Reg H data');
    const all=list(pokemon);
    const errors=new Set();
    for (const row of all) {
      try {prepare(row,extend);}
      catch (e) {errors.add(e.message);}
    }
    if (errors.size) throw Error([...errors].join('\n'));
    csv(all);
  } else {
    const rows=extensions().filter(r=>!arg||r.id===arg);
    if (!rows.length) throw Error('No such plan ' + arg);
    for (const row of rows) {
      const {team}=prepare(row,extend);
      if (arg) console.log(paste(team));
    }
    if (!arg) console.log('Validated ' + rows.length + ' additional fours');
  }
}
