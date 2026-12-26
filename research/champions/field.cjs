'use strict';
// Synthetic opposing fours. No actual player's team or lead choice is assumed.
const {dex,make,validate,validator,random}=require('./rules.cjs');
const {months,csv,readCSV}=require('./usage.cjs');
const order=map=>Object.keys(map).sort((a,b)=>map[b]-map[a]);
const pre={
  Charizard:'Blaze',Salamence:'Intimidate',Gardevoir:'Trace',Floette:'Flower Veil',Raichu:'Lightning Rod',
  Garchomp:'Rough Skin',Froslass:'Cursed Body',Metagross:'Clear Body',Mawile:'Intimidate',
  Staraptor:'Intimidate',Gengar:'Cursed Body',Dragonite:'Multiscale',Tyranitar:'Sand Stream',
  Camerupt:'Solid Rock',Blastoise:'Torrent',Absol:'Super Luck',Venusaur:'Chlorophyll',Swampert:'Torrent',
};
const tweaks={
  'Charizard-Mega-Y':'Modest:2/0/0/32/0/32',
  'Raichu-Mega-Y':'Timid:2/0/0/32/0/32',
};
function template(name,record) {
  const q=dex.species.get(name);
  const mega=q.forme.startsWith('Mega');
  const species=mega?Object.keys(dex.items.get(q.requiredItem).megaStone)[0]:name;
  const base=dex.species.get(species);
  const ability=mega?pre[q.baseSpecies]||base.abilities[0]:order(record.abilities)[0];
  const item=order(record.items).find(n=>n!=='Nothing'&&dex.items.get(n).exists)||'';
  const moves=order(record.moves).filter(n=>n!=='Nothing' && dex.moves.get(n).exists &&
    !(item.startsWith('Choice')&&dex.moves.get(n).category==='Status'));
  // Keep at least one attack for the basic policy, including on support sets.
  const chosen=moves.slice(0,4);
  if(chosen.every(m=>dex.moves.get(m).category==='Status'))chosen[3]=moves.find(m=>dex.moves.get(m).category!=='Status');
  const profile=tweaks[name]||order(record.spreads).find(s=>s.split(':')[1].split('/').reduce((a,b)=>a+Number(b),0)===66);
  const row={name,species,item,ability,profile,moves:chosen.join('|')};
  const errors=validator.validateSet(toSet(row));
  if(errors)throw Error(name+' '+errors.join('/'));
  return row;
}
const toSet=r=>make(r.species,r.item,r.ability,r.profile,r.moves.replaceAll('|',','));
const templateList=()=>readCSV(__dirname+'/sets.csv');
const schedules=()=>readCSV(__dirname+'/field.csv');
function field(phase) {
  const map=new Map(templateList().map(r=>[r.name,toSet(r)]));
  const selection=schedules().filter(r=>r.phase===phase);
  if(!selection.length)throw Error('Invalid phase '+phase);
  return selection.map(({id,a,b,c,d})=>({id,phase,...validate([a,b,c,d].map(name=>map.get(name)))}));
}
const phases=[['screen','S',32],['tune','T',48],['test','V',128]];
function build(data,templates,config={}) {
  const rng=random(config.seed||[1824,55,710,2811]),out=[],seen=new Set(config.exclude||[]);
  function choose(names,weight) {
    const weights=names.map(weight);
    let r=rng.unit()*weights.reduce((a,b)=>a+b,0);
    for(const [i,n] of names.entries()) if((r-=weights[i])<0)return n;
    return names.at(-1);
  }
  const names=templates.map(r=>r.name);
  const base=name=>dex.species.get(name).baseSpecies;
  const item=Object.fromEntries(templates.map(r=>[r.name,r.item]));
  const mega=n=>dex.species.get(n).forme.startsWith('Mega');
  const weather=new Set(['Charizard-Mega-Y','Pelipper','Politoed','Torkoal','Froslass-Mega','Ninetales-Alola',
    'Tyranitar','Tyranitar-Mega','Hippowdon']);
  const support=new Set(['Indeedee-F','Sinistcha','Whimsicott','Maushold','Farigiraf','Grimmsnarl','Sableye','Vivillon']);
  const usage=n=>data[n].usage.weighted;
  const lead=n=>data[n].lead?.weighted||usage(n);
  for(const [phase,prefix,size] of config.phases||phases) for(let i=0;i<size;){
    const team=[choose(names,lead)];
    while(team.length<4) {
      const valid=names.filter(n=>team.every(t=>base(t)!==base(n)&&item[t]!==item[n]&&!(mega(t)&&mega(n))&&
        !(support.has(n)&&support.has(t))&&!(weather.has(n)&&weather.has(t))));
      const weight=n=>.25*usage(n)+.75*team.reduce((s,t)=>s+(data[t].teammates[n]??0),0)/team.length;
      team.push(choose(valid,weight));
    }
    const key=team.map(base).sort().join('/');
    if(seen.has(key))continue;
    seen.add(key);
    const [a,b,c,d]=team;
    out.push({phase,id:prefix+String(++i).padStart(3,'0'),a,b,c,d});
  }
  return out;
}
module.exports={field,schedules,templateList,toSet,build,template};
if(require.main===module) {
  const [, ,dir,prefix]=process.argv;
  if(dir==='check') {
    for(const [phase] of phases) console.log(phase,field(phase).length);
  } else {
    const data=months(dir).at(-1).pokemon;
    const rows=Object.keys(data).slice(0,72).map(n=>template(n,data[n]));
    const selections=build(data,rows);
    const map=new Map(rows.map(row=>[row.name,toSet(row)]));
    for(const {a,b,c,d} of selections) validate([a,b,c,d].map(n=>map.get(n)));
    csv(rows,prefix+'/sets.csv');
    csv(selections,prefix+'/field.csv');
  }
}
