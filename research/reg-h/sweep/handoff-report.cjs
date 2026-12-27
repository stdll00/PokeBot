'use strict';
const path=require('node:path');
const {checked}=require('./lab.cjs');
const {observed,pair}=require('./assay.cjs');
const {csv,read}=require('./stats.cjs');
const {flag}=require('./events.cjs');
const {bits}=require('./witness.cjs');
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
// A win with a spectacular log may still be a win in the paired control.
// Condition only on the tested arm. Rows overlap and are descriptive.
function matched(d,mode,ref) {
  const i=d.modes.indexOf(mode),j=d.modes.indexOf(ref);
  if(i<0||j<0)throw Error('Unknown comparison '+mode+'/'+ref);
  const tags={all:0,policy:flag.policy,berryBoost:marks.berryBoost,policyBoom:marks.policyBoom,
    doubleKO:bits.doubleKO,psych:bits.psych,costar:bits.costar,dualCopy:marks.dualCopy,copyKO:bits.copyKO,
    song:flag.song,perish:flag.perish};
  return Object.entries(tags).map(([event,bit])=>{
    const a={id:d.id,mode,ref,event,n:0,win:0,refWin:0,gain:0,loss:0,delta:0,gainExample:'',lossExample:''};
    for(const [b,games] of d.games.entries())for(const [k,row] of games.entries()){
      if(bit&&!(Math.floor(row[i]/bit)%2))continue;
      const win=row[i]%2,other=row[j]%2;
      const example=d.boards[b]+' '+(k+1);
      a.n++;a.win+=win;a.refWin+=other;a.delta+=win-other;
      if(win>other){a.gain++;a.gainExample||=example;}
      if(win<other){a.loss++;a.lossExample||=example;}
    }
    return a;
  }).filter(a=>a.n);
}
function events(rows,dir,file){
  const details=[];
  for(const row of rows){
    const d=read(dir,row.id);
    for(const [a,b] of [[row.selected,'plain'],[row.selected,'standard'],...row.pairs]){
      details.push(...matched(d,a,b));
    }
  }
  csv(details,file);
}
module.exports={metrics,screen,matched,events};
if(require.main===module)screen(...process.argv.slice(2));
