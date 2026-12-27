'use strict';
const path=require('node:path');
const {checked}=require('./lab.cjs');
const {observed,pair}=require('./assay.cjs');
const {csv}=require('./stats.cjs');
const {field}=require('./field.cjs');
const {list,team,marks,design}=require('./handoff.cjs');
const metrics=(d,mode)=>{
  const m=d.modes.indexOf(mode);
  const stats=observed(d,mode);
  for(const [name,bit] of Object.entries(marks)){
    const selected=d.games.flat().filter(x=>Math.floor(x[m]/bit)%2);
    stats[name]=selected.length;
    stats['win'+name[0].toUpperCase()+name.slice(1)]=selected.filter(x=>x[m]%2).length;
    if(selected.length>stats.policy)throw Error('Unattributed event '+name);
  }
  return stats;
};
function screen(root,file){
  const boards=field('tune').map(b=>b.id);
  const {n,series}=design.tune;
  const best=[],modes=[],pairs=[];
  for(const row of list()){
    const {id,left,right,band,peak,bench,trigger}=row;
    const {modes:arms}=team(row);
    const d=checked(path.join(root,'tune'),id,boards,arms,n,series);
    const tag={id,left,right,band,peak,bench,trigger};
    const scored=arms.map(m=>({...tag,...metrics(d,m)}));
    const choices=scored.filter(r=>!['plain','standard'].includes(r.mode));
    choices.sort((a,b)=>b.win-a.win||b.romance-a.romance);
    best.push(choices[0]);
    modes.push(...scored);
    for(const [a,b] of [['hit','plain'],['hit','standard'],['psych','hit'],['blast','hit'],['delay','hit'],['song','blast']]){
      if(arms.includes(a))pairs.push({...tag,...pair(d,[a,b])});
    }
  }
  best.sort((a,b)=>b.romance-a.romance);
  csv(best,file+'.csv');
  csv(modes,file+'-modes.csv');
  csv(pairs,file+'-pairs.csv');
  console.log(best.length,'plans',modes.length,'arms',modes.reduce((s,r)=>s+r.n,0),'games',
    modes.reduce((s,r)=>s+r.other,0),'unresolved');
}
module.exports={metrics,screen};
if(require.main===module)screen(...process.argv.slice(2));
