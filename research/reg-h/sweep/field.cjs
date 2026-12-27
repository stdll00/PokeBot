// Independent opponent rosters. These are synthetic selections, not battle replays.
const fs=require('node:fs');
const {Dex,PRNG}=require('@pkmn/sim');
const {make,pack}=require('./catalog.cjs');
const {snapshot}=require('./history.cjs');
const {csv,loadCSV}=require('./stats.cjs');
const templates=new Map(fs.readFileSync(__dirname+'/field.txt','utf8').trim().split(/\r?\n/)
  .filter(row=>row && !row.startsWith('#')).map(row=>{
    const [name,item,ability,tera,nature,spread,attacks]=row.split('|');
    const ivs=['Quiet','Relaxed','Brave','Sassy'].includes(nature)?{spe:0}:{};
    const p=make(name,item,ability,tera,[nature,...spread.split(' ').map(Number)],attacks,ivs);
    return [name,p];
  }));
// Distinct map of four species for every draw, even across stages.
const stages=[['tune','202410',48],['check','202411',64],['final','202409',96],['final','202511',96]];
function generate(dir,schedule=stages,exclude=[],seed=[41,309,1105,7007]) {
  const used=new Set(exclude.map(names=>[...names].sort().join('/'))), out=[];
  const rng=new PRNG(seed);
  const choose=(names,weight)=>{
    const values=names.map(weight);
    let needle=rng.next()*values.reduce((a,b)=>a+b,0);
    for(const [i,n] of names.entries()) if ((needle-=values[i])<0) return n;
    return names.at(-1);
  };
  const support=new Set(['Amoonguss','Indeedee-F','Whimsicott','Electabuzz','Sinistcha','Murkrow',
    'Grimmsnarl','Magmar','Gothitelle','Clefairy','Smeargle']);
  for(const [phase,month,count] of schedule) {
    const data=snapshot(dir,month);
    const pool=[...templates.keys()].filter(n=>data[n]?.usage.weighted>0);
    const usage=n=>data[n].usage.weighted;
    // An empirical teammate weight mixed with marginal usage so uncommon leads remain possible.
    const paired=(team,n)=>.25*usage(n)+.75*team.reduce((s,t)=>s+(data[t].teammates[n]||0),0)/team.length;
    const base=n=>Dex.species.get(n).baseSpecies;
    const item=n=>templates.get(n).item;
    for(let i=0;i<count;) {
      const team=[choose(pool,usage)];
      while(team.length<4) {
        const valid=pool.filter(n=>team.every(t=>base(n)!==base(t) && item(n)!==item(t)));
        team.push(choose(valid,n=>paired(team,n)));
      }
      if (team.includes('Tatsugiri') && !team.includes('Dondozo')) continue;
      if (team.filter(n=>support.has(n)).length>1) continue;
      if (team.includes('Torkoal') && (team.includes('Pelipper') || team.includes('Politoed'))) continue;
      const key=[...team].sort().join('/');
      if (used.has(key)) continue;
      used.add(key);
      const id=(phase==='fresh'?'N':phase[0].toUpperCase())+month.slice(-4)+'-'+String(++i).padStart(2,'0');
      out.push({phase,id,month,a:team[0],b:team[1],c:team[2],d:team[3]});
    }
  }
  return out;
}
const challenges=[
  ['fog','Weezing-Galar','Slaking','Dragonite','Kingambit'],
  ['haze','Murkrow','Primarina','Incineroar','Garchomp'],
  ['sun','Lilligant-Hisui','Torkoal','Porygon2','Ursaluna'],
  ['mice','Maushold','Annihilape','Gholdengo','Dragonite'],
  ['rain','Pelipper','Archaludon','Basculegion','Amoonguss'],
  ['snow','Ninetales-Alola','Baxcalibur','Sneasler','Farigiraf'],
  ['sand','Tyranitar','Excadrill','Gardevoir','Sinistcha'],
  ['command','Dondozo','Tatsugiri','Glimmora','Dragonite'],
  ['speed','Whimsicott','Typhlosion-Hisui','Garchomp','Rillaboom'],
  ['psychic','Indeedee-F','Armarouge','Gallade','Torkoal'],
  ['room','Farigiraf','Ursaluna','Torkoal','Incineroar'],
  ['fake','Rillaboom','Sneasler','Kingambit','Dragonite'],
  ['tag','Gothitelle','Incineroar','Basculegion','Whimsicott'],
  ['guard','Gallade','Indeedee-F','Hatterene','Ursaluna'],
  ['redirect','Electabuzz','Gholdengo','Dragonite','Rillaboom'],
  ['powder','Amoonguss','Volcarona','Garchomp','Gholdengo'],
  ['ghosts','Gholdengo','Annihilape','Basculegion','Incineroar'],
  ['double','Garchomp','Dragonite','Kingambit','Primarina'],
  ['thorn','Smeargle','Ursaluna-Bloodmoon','Kingambit','Talonflame'],
  ['dark','Hydreigon','Kingambit','Incineroar','Amoonguss'],
  ['trap','Indeedee','Hatterene','Torkoal','Ursaluna'],
  ['burn','Talonflame','Garchomp','Archaludon','Gholdengo'],
  ['swift','Pelipper','Basculegion','Archaludon','Incineroar'],
  ['spread','Gholdengo','Sylveon','Garchomp','Dragonite'],
];
function board({id,phase,month,a,b,c,d}) {
  const team=[a,b,c,d].map(n=>{
    if (!templates.has(n)) throw Error('Unknown opponent ' + n);
    return structuredClone(templates.get(n));
  });
  const packed=pack(structuredClone(team));
  return {id,phase,month,team,packed};
}
function field(phase) {
  const rows=phase==='hard' ? challenges.map(([id,a,b,c,d])=>({id,phase,a,b,c,d})) :
    loadCSV(__dirname+'/'+(['fresh','wide'].includes(phase)?phase:'field')+'.csv').filter(r=>r.phase===phase);
  if (!rows.length) throw Error('No such phase ' + phase);
  return rows.map(board);
}
function fresh(dir){
  const excluded=['tune','check','final','hard'].flatMap(k=>field(k).map(b=>b.team.map(p=>p.species)));
  const out=generate(dir,[['fresh','202412',80],['fresh','202511',80]],excluded,[35,61,109,864]);
  out.forEach(board);
  return out;
}
function wide(dir){
  const excluded=['tune','check','final','hard','fresh'].flatMap(k=>field(k).map(b=>b.team.map(p=>p.species)));
  const months=['202409','202410','202411','202412','202511'];
  return generate(dir,months.map(month=>['wide',month,80]),excluded,[771,223,7,604]);
}
module.exports={field,templates,generate,board,fresh,wide};
if (require.main===module) {
  const out=({fresh,wide}[process.argv[3]]||generate)(process.argv[2]);
  out.map(board);
  field('hard');
  csv(out);
}
