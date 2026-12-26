'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {schedule,settings,play}=require('./play.cjs');
const {classify}=require('./events.cjs');
const {list,entry}=require('./teams.cjs');
function check(d,id,modes,boards,n,series) {
  if(d.id!==id||d.n!==n||d.series!==series||d.modes.join()!==modes.join()||d.boards.join()!==boards.join()||
    d.games.length!==boards.length||d.games.some(g=>g.length!==n||g.some(row=>row.length!==modes.length||
    row.some(m=>!Number.isSafeInteger(m)||m<0))))throw Error('Invalid or incompatible results '+id);
  return d;
}
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function one(dir,fixtures,config,p,get=entry,simulate=play,score=classify) {
  const names=fixtures.map(f=>f.id),{id,modes}=p,{series,n}=config;
  const cache=path.join(dir,'.progress'),file=path.join(dir,id+'.json'),temp=path.join(cache,id+'.json');
  const resume=process.env.RESUME==='1';
  if(resume&&fs.existsSync(file)) {check(read(file),id,modes,names,n,series);return 0;}
  const {variants}=get(p);
  const games=[];
  fs.mkdirSync(cache,{recursive:true});
  if(resume&&fs.existsSync(temp)) {
    const d=read(temp);
    games.push(...check(d,id,modes,names.slice(0,d.boards.length),n,series).games);
  }
  const start=games.length;
  for(const f of fixtures.slice(start)) {
    games.push(f.samples.map(({seed,opponent})=>modes.map(mode=>{
      const plan=variants.get(mode);
      const battle=simulate(plan,opponent,seed);
      return score(battle,plan);
    })));
    if(games.length===names.length||games.length%8===0){
      fs.writeFileSync(temp+'.part',JSON.stringify({id,n,series,modes,boards:names.slice(0,games.length),games}));
      fs.renameSync(temp+'.part',temp);
    }
  }
  fs.renameSync(temp,file);
  return n*modes.length*(games.length-start);
}
function batch(plans,phase,dir,shard=0,shards=1,ids='all',options={}) {
  if(!Number.isInteger(+shard)||!Number.isInteger(+shards)||+shard<0||+shard>=+shards)throw Error('Bad shard');
  const selected=plans.filter((r,i)=>i%shards===+shard&&(ids==='all'||ids.split(',').includes(r.id)));
  if(!selected.length)throw Error('No matching plan');
  const cfg=options.config||settings[phase];
  const fixtures=options.fixtures||schedule(phase,cfg);
  let n=0;
  for(const p of selected){
    n+=one(dir,fixtures,cfg,p,options.entry,options.play,options.score);
    console.log(p.id,n);
  }
}
module.exports={read,check,one,batch};
if(require.main===module)batch(list(),...process.argv.slice(2));
