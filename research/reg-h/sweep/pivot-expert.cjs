'use strict';
// Play both sides with the actual arena API. P2 sees the preset (including
// the possibility of a pivot), never P1's submitted move or control label.
const path=require('node:path');
const {game,roster}=require('../arena/bench.cjs');
const {build}=require('./pivot.cjs');
const {plans}=require('./pivot-check.cjs');
const {seeds}=require('./play.cjs');
const {csv,loadCSV}=require('./stats.cjs');
const opponents=roster.filter(r=>!r.trigger);
function duel(p,foe,mode,seed){
  const visible=mode==='standard'?{...p.alt,trigger:''}:p;
  const plan=mode==='plain'?{...p,trigger:''}:visible;
  const b=game.start([plan,foe],[...seed]);
  try{
    let steps=0;
    while(!b.ended&&b.turn<=60){
      if(++steps>160)throw Error('Stalled battle '+p.id+' '+foe.id);
      const red=game.decide(b,1,[visible,foe],'expert');
      const blue=game.decide(b,0,[plan,foe],'normal');
      game.resolve(b,[blue,red]);
    }
    return b.winner||'draw';
  }finally{b.destroy();}
}
function run(row,file){
  const p=build(row),out=[];
  for(const [i,foe] of opponents.entries()){
    const [seed]=seeds(29,i,1);
    const r={id:row.id,foe:foe.id};
    for(const m of ['pivot','plain','standard'])r[m]=duel(p,foe,m,seed);
    out.push(r);
    console.log(row.id,foe.id,r.pivot,r.plain,r.standard);
  }
  csv(out,file);
}
function verifyBench(file){
  const bench=require('./pivot-bench.cjs'),out=[];
  for(const row of bench.rows('fresh')){
    const p=bench.entry(row).variants.get('pivot');
    for(const [i,foe] of opponents.entries()){
      const [seed]=seeds(29,i,1);
      const pivot=duel(p,foe,'pivot',seed);
      out.push({id:p.id,selected:row.selected,foe:foe.id,pivot});
      console.log(p.id,foe.id,pivot);
    }
  }
  csv(out,file);
}
function merge(dir,file){
  const rows=[];
  for(const r of plans()){
    const data=loadCSV(path.join(dir,r.id+'.csv'));
    if(data.length!==opponents.length||data.some((d,i)=>d.id!==r.id||d.foe!==opponents[i].id||
      ['pivot','plain','standard'].some(k=>!['P1','P2','draw'].includes(d[k]))))throw Error(r.id);
    rows.push(...data);
  }
  csv(rows,file);
}
if(require.main===module){
  const [id,file,target]=process.argv.slice(2);
  if(id==='merge')merge(file,target);
  else if(id==='bench')verifyBench(file);
  else run(plans().find(r=>r.id===id),file);
}
