'use strict';
const {Dex,Battle,Teams,TeamValidator,PRNG}=require('@pkmn/sim');
const dex=Dex.mod('champions',require('@pkmn/mods/champions'));
const formatid='gen9championsvgc2026regmd';
const format=dex.formats.get(formatid);
const validator=TeamValidator.get(format);
if (validator.dex.currentMod!=='champions' || validator.ruleTable.pickedTeamSize!==4 ||
  validator.ruleTable.minTeamSize!==6) throw Error('Champions rules not installed');
const labels=['hp','atk','def','spa','spd','spe'];
const stats={
  fast:'Timid:2/0/0/32/0/32',special:'Modest:2/0/0/32/0/32',bulky:'Modest:32/0/2/32/0/0',
  physical:'Adamant:2/32/0/0/0/32',strong:'Adamant:32/32/0/0/2/0',jolly:'Jolly:2/32/0/0/0/32',
  quick:'Timid:32/0/2/0/0/32',wall:'Bold:32/0/32/0/2/0',careful:'Careful:32/2/0/0/32/0',
  slow:'Brave:32/32/0/0/2/0',quiet:'Quiet:32/0/2/32/0/0',balance:'Calm:32/0/16/0/18/0',
};
function make(species,item,ability,profile,moves) {
  const d=dex.species.get(species);
  const [nature,ev]=(stats[profile]||profile).split(':');
  const spread=ev.split('/').map(Number);
  if(spread.length!==6||spread.some(v=>!Number.isInteger(v)||v<0||v>32)||spread.reduce((s,v)=>s+v)!==66) {
    throw Error('Stat Points '+species+' '+profile);
  }
  if (!d.exists || !dex.abilities.get(ability).exists || item&&!dex.items.get(item).exists) {
    throw Error([species,item,ability].join('/'));
  }
  const names=moves.split(',').map(m=>{
    if (!dex.moves.get(m).exists) throw Error('Unknown move '+m);
    return dex.moves.get(m).name;
  });
  if(names.length!==4 || new Set(names).size!==4)throw Error('Moveset '+species+' '+moves);
  const gender=d.gender||(d.genderRatio.M?'M':'F');
  return {name:d.baseSpecies,species:d.name,item,ability,nature,gender,level:50,
    evs:Object.fromEntries(labels.map((k,i)=>[k,spread[i]])),moves:names};
}
// The official format requires six at preview. The last two slots never enter
// a battle. Both players explicitly select the first four, in a fixed order.
const unused=[
  ['Dragonite','','Multiscale','physical','extremespeed,dragonclaw,protect,icepunch'],
  ['Garchomp','','Rough Skin','jolly','earthquake,dragonclaw,protect,rockslide'],
  ['Gengar','','Cursed Body','fast','shadowball,sludgebomb,protect,icywind'],
  ['Rillaboom','','Grassy Surge','strong','fakeout,woodhammer,grassyglide,highhorsepower'],
  ['Incineroar','','Intimidate','strong','fakeout,flareblitz,partingshot,darkestlariat'],
  ['Sylveon','','Pixilate','bulky','hypervoice,protect,moonblast,quickattack'],
].map(e=>make(...e));
function validate(four) {
  if(four.length!==4)throw Error('Select four Pokémon');
  const names=new Set(four.map(s=>dex.species.get(s.species).baseSpecies));
  const team=structuredClone(four.concat(unused.filter(s=>!names.has(s.species)).slice(0,2)));
  const errors=validator.validateTeam(team);
  if(errors)throw Error(errors.join('\n'));
  return {team:team.slice(0,4),six:team,packed:Teams.pack(team)};
}
function paste(team) {return Teams.export(team).replace(/ +$/gm,'').trim();}
function random(seed) {
  const r=new PRNG(seed);
  return {draw:n=>r.random(n),unit:()=>r.random()};
}
function seeds(series,index,n) {
  const prng=random([4803,218,series,index]);
  return Array.from({length:n},()=>Array.from({length:4},()=>prng.draw(65536)));
}
module.exports={dex,Battle,formatid,format,validator,make,validate,paste,seeds,random};
if (require.main===module) {
  console.log(format.name,validator.ruleTable.pickedTeamSize);
  for(const s of unused) {
    const errors=validator.validateSet(structuredClone(s));
    if(errors) console.log(errors);
  }
  console.log(seeds(1,0,1));
}
