'use strict';
// Two AI settings against each other, as ../versus.cjs does: the same teams,
// seats and seed twice, exchanging only which setting controls which side.
//   node swap.cjs <file.jsonl> <pairs> <json: {"name":{tuning}}> [series]
const fs=require('node:fs');
const os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {create}=require('./engine.cjs');
const {fixed}=require('./field.cjs');
function teamsFor(i,list){
  const n=list.length,a=i%n,k=1+(Math.floor(i/n)*7)%(n-1);
  return [list[a],list[(a+k)%n]];
}
if(!isMainThread&&workerData?.swap){
  const old=create(),ais=Object.fromEntries(Object.entries(workerData.swap).map(([k,t])=>[k,create(t)]));
  parentPort.on('message',([name,i,side])=>{
    const teams=teamsFor(i,fixed),b=old.start(teams,[workerData.series,9,i,2028]);
    let ms=0,n=0,r;
    try{
      while(!b.ended&&b.turn<60)old.resolve(b,[0,1].map(k=>{
        if(k!==side)return old.decide(b,k,teams,'expert');
        const t=performance.now(),o=ais[name].decide(b,k,teams,'expert');
        if(b.sides[k].requestState==='move'){ms+=performance.now()-t;n++;}
        return o;
      }));
      r={win:b.winner?+(b.winner==='P'+(side+1)):.5,turn:b.turn,ms:Math.round(ms/Math.max(1,n))};
    }catch(e){r={win:0,error:String(e.message).slice(0,160)};}
    finally{b.destroy();}
    parentPort.postMessage({name,i,side,teams:teams.map(t=>t.id),...r});
  });
}else if(require.main===module){
  const [file,pairs,json,series=73]=process.argv.slice(2),done=new Set();
  if(fs.existsSync(file))for(const l of fs.readFileSync(file,'utf8').split('\n'))if(l){const r=JSON.parse(l);done.add([r.name,r.i,r.side].join());}
  const jobs=[],swap=JSON.parse(json);
  for(let i=0;i<+pairs;i++)for(const name in swap)for(const s of [0,1])if(!done.has([name,i,s].join()))jobs.push([name,i,s]);
  let next=0;
  for(let k=0;k<Math.min(os.availableParallelism(),jobs.length);k++){
    const w=new Worker(__filename,{workerData:{swap,series:+series}});
    const send=()=>next<jobs.length?w.postMessage(jobs[next++]):w.terminate();
    w.on('message',r=>{fs.appendFileSync(file,JSON.stringify(r)+'\n');send();});
    send();
  }
}
