'use strict';
// Change the back two only. Keep the turn-one instructions fixed.
const path=require('node:path');
const {build,list,guide}=require('./pivot.cjs');
const {make,paste}=require('./catalog.cjs');
const {templates,field}=require('./field.cjs');
const {play}=require('./play.cjs');
const {counter}=require('./counter.cjs');
const {experiment,revised}=require('./trial.cjs');
const {witness}=require('./witness.cjs');
const {checked}=require('./lab.cjs');
const {csv,summary,loadCSV}=require('./stats.cjs');
const {observed,pair}=require('./assay.cjs');
const design={check:{series:30,n:2},fresh:{series:31,n:2}};
const arms=['original','sash','fish','sashFish','grass','dragon'];
function variant(p,mode){
  if(!arms.includes(mode))throw Error(mode);
  return revised(p,t=>{
    if(['sash','sashFish'].includes(mode))t[2].item='Focus Sash';
    if(['fish','sashFish'].includes(mode))t[3]=make('Basculegion','Choice Scarf','Adaptability','Ghost',
      'offense','lastrespects,wavecrash,aquajet,flipturn');
    if(mode==='grass')t[3]=structuredClone(templates.get('Rillaboom'));
    if(mode==='dragon')t[3]=structuredClone(templates.get('Dragonite'));
  });
}
function rows(phase){
  const short=list().filter(r=>['K001','K013'].includes(r.id));
  if(phase==='check')return short;
  const choices=loadCSV(__dirname+'/pivot-bench-screen.csv');
  return short.map(r=>({...r,selected:choices.find(c=>c.id===r.id).mode}));
}
function entry(row){
  const p=build(row);
  const modes=row.selected?['plain','standard','pivot','original','scrappy']:arms;
  const variants=new Map();
  for(const m of modes){
    const test=variant(m==='standard'?p.alt:p,arms.includes(m)?m:row.selected);
    variants.set(m,m==='scrappy'?revised(test,t=>{t[2].ability='Scrappy';}):test);
  }
  function simulate(opp,m,seed,trace=false){
    const plan=variants.get(m);
    return witness(play(plan,opp,m,seed,{trace,blue:guide,red:counter}),plan);
  }
  return {p,modes,simulate,variants};
}
function report(phase,root,file){
  const out=[],comp=[],{n,series}=design[phase];
  for(const row of rows(phase)){
    const {id,selected}=row;
    const d=checked(path.join(root,phase),id,field(phase).map(b=>b.id),entry(row).modes,n,series);
    if(phase==='check'){
      for(const m of arms)out.push({id,...summary(d,m,'original')});
    }else{
      out.push({id,selected,...observed(d,'pivot')});
      for(const ref of d.modes.filter(m=>m!=='pivot'))comp.push({id,selected,...pair(d,['pivot',ref],true)});
    }
  }
  if(phase==='check')out.sort((a,b)=>a.id.localeCompare(b.id)||b.win-a.win);
  csv(out,file+'.csv');
  if(comp.length)csv(comp,file+'-pairs.csv');
}
module.exports={rows,entry,variant};
if(require.main===module){
  const [phase,root,shard,shards,id,board,m,k]=process.argv.slice(2);
  if(shard==='report')report(phase,root,shards);
  else if(shard==='paste')console.log(paste(entry(rows(phase).find(r=>r.id===shards)).variants.get('pivot').team));
  else experiment(phase,path.join(root,phase),shard,shards,id,board,m,k,rows(phase),entry,design);
}
