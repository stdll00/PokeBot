'use strict';
// Play arms (a team plus a policy) against a set of opponents, in parallel.
// Every arm meets the same opponents, seats and seeds. The opponent is always
// the site's expert AI. Finished games are appended to a file and skipped on
// the next run.
const fs=require('node:fs');
const os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {create}=require('./engine.cjs');
const {opponents}=require('./field.cjs');
const foe=create(); // the site's expert AI, unless an arm names another
const ours=new Map();
const engine=tuning=>{
  const k=JSON.stringify(tuning||{});
  if(!ours.has(k))ours.set(k,create(tuning||{}));
  return ours.get(k);
};
const limit=60;
function play(arm,opp,seed,side,trace){
  const ai=engine(arm.tuning),teams=side?[opp,arm.team]:[arm.team,opp];
  const b=foe.start(teams,seed);
  try{
    for(let n=0;!b.ended&&b.turn<limit;n++){
      if(n>4*limit)throw Error('No progress');
      foe.resolve(b,[0,1].map(i=>i===side?ai.decide(b,i,teams,arm.level):(arm.foe?engine(arm.foe):foe).decide(b,i,teams,'expert')));
    }
    if(trace)trace(b.log);
    return {win:b.winner?+(b.winner==='P'+(side+1)):.5,turn:b.turn};
  }finally{b.destroy();}
}
// Game i of a stage: opponent, seat and seed. Rounds alternate the seat.
const setup=(list,series,i)=>{
  const j=i%list.length,round=Math.floor(i/list.length);
  return {opp:list[j],side:(j+round)%2,seed:[series,j+1,round+1,2026],round};
};
async function run({file,arms,field,rounds,series,dir,from=0,count},onDone){
  const list=opponents(field,dir),games=count||rounds*list.length;
  const done=new Set();
  if(fs.existsSync(file))for(const l of fs.readFileSync(file,'utf8').split('\n'))if(l){const r=JSON.parse(l);done.add(r.arm+'#'+r.field+'#'+r.i);}
  const jobs=[];
  for(let i=from;i<games;i++)for(const a of arms)if(!done.has(a.id+'#'+field+'#'+i))jobs.push([a.id,i]);
  const n=Math.min(os.availableParallelism(),jobs.length);
  let next=0,finished=0;
  await Promise.all(Array.from({length:n},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{workerData:{arms,field,series,dir}});
    const send=()=>next<jobs.length?w.postMessage(jobs[next++]):(w.terminate(),resolve());
    w.on('message',m=>{
      if(m.row){fs.appendFileSync(file,JSON.stringify(m.row)+'\n');finished++;onDone?.(finished,jobs.length);}
      send();
    });
    w.on('error',reject);
  })));
}
if(!isMainThread&&workerData?.arms){
  const {arms,field,series,dir}=workerData,list=opponents(field,dir),byId=new Map(arms.map(a=>[a.id,a]));
  parentPort.on('message',([id,i])=>{
    const {opp,side,seed}=setup(list,series,i);
    let r;
    try{r=play(byId.get(id),opp,seed,side);}
    catch(e){r={win:0,turn:0,error:String(e.message).slice(0,120)};}
    parentPort.postMessage({row:{arm:id,field,i,opp:opp.id,side,...r}});
  });
  parentPort.postMessage({});
}
function load(file){
  return fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
}
function table(rows){
  const by=new Map();
  for(const r of rows){if(!by.has(r.arm))by.set(r.arm,[]);by.get(r.arm).push(r);}
  return [...by].map(([arm,l])=>({arm,n:l.length,win:l.reduce((s,r)=>s+r.win,0),rate:+(100*l.reduce((s,r)=>s+r.win,0)/l.length).toFixed(1),
    turns:+(l.reduce((s,r)=>s+r.turn,0)/l.length).toFixed(1),errors:l.filter(r=>r.error).length}))
    .sort((a,b)=>b.rate-a.rate);
}
module.exports={run,play,setup,load,table};
