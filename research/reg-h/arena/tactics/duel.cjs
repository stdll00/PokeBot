'use strict';
// The playout player against the expert AI: same teams, seats and seed, played
// twice with the players exchanged. Records every turn where the playout
// player's order differs from the order the expert would give.
//   node duel.cjs <file.jsonl> <pairs> [from] [spread|mirror]
const fs=require('node:fs');
const os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {fixed}=require('./field.cjs');
// The same order of pairs as ../versus.cjs.
function teamsFor(i,list){
  const n=list.length,a=i%n,k=1+(Math.floor(i/n)*7)%(n-1);
  return [list[a],list[(a+k)%n]];
}
function one(i,slow,model){
  const R=require('./rollout.cjs'),g=R.game,teams=teamsFor(i,fixed),b=g.start(teams,[72,9,i,2027]),notes=[];
  let ms=0,n=0;
  try{
    while(!b.ended&&b.turn<60){
      const orders=[0,1].map(k=>{
        if(k!==slow)return g.decide(b,k,teams,'expert');
        const t=performance.now(),o=R.decide(b,k,teams,{model});
        if(b.sides[k].requestState==='move'){ms+=performance.now()-t;n++;
          const e=g.decide(b,k,teams,'expert');
          notes.push([b.turn,g.order(o),g.order(e),b.sides[k].active.map(p=>p.fainted?'-':p.species.id).join('/'),b.sides[1-k].active.map(p=>p.fainted?'-':p.species.id).join('/')]);}
        return o;
      });
      g.resolve(b,orders);
    }
    return {i,slow,teams:teams.map(t=>t.id),win:b.winner?+(b.winner==='P'+(slow+1)):.5,turn:b.turn,ms:Math.round(ms/Math.max(1,n)),notes};
  }finally{b.destroy();}
}
if(!isMainThread&&workerData?.duel)parentPort.on('message',([i,s])=>{
  let r;try{r=one(i,s,workerData.model);}catch(e){r={i,slow:s,win:0,error:String(e.message).slice(0,200)};}
  parentPort.postMessage(r);
});
else if(require.main===module){
  const [file,pairs,from=0,model='spread']=process.argv.slice(2),done=new Set();
  if(fs.existsSync(file))for(const l of fs.readFileSync(file,'utf8').split('\n'))if(l){const r=JSON.parse(l);done.add(r.i+'/'+r.slow);}
  const jobs=[];
  for(let i=+from;i<+pairs;i++)for(const s of [0,1])if(!done.has(i+'/'+s))jobs.push([i,s]);
  let next=0;
  for(let k=0;k<Math.min(os.availableParallelism(),jobs.length);k++){
    const w=new Worker(__filename,{workerData:{duel:true,model}});
    const send=()=>next<jobs.length?w.postMessage(jobs[next++]):w.terminate();
    w.on('message',r=>{fs.appendFileSync(file,JSON.stringify(r)+'\n');send();});
    send();
  }
}
