'use strict';
// Which first-turn orders does the expert AI underrate? For each team, play
// every plausible first turn out against a set of opponents and compare it
// with the expert's own choice. Replies are sampled, not read (see rollout.cjs).
//   node probe.cjs <file.jsonl> <stats dir> <field> <count> <team ids>
const fs=require('node:fs');
const os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {opponents,fixed}=require('./field.cjs');
const {plans,team}=require('./plans.cjs');
const find=id=>fixed.find(t=>t.id===id)||team(plans.find(p=>p.id===id),{script:undefined});
function one(t,opp,i,dir){
  const R=require('./rollout.cjs'),g=R.game,teams=[t,opp],b=g.start(teams,[88,i+1,3,2026]);
  try{
    const s=b.sides[0],list=g.choices(s),base=g.baseline(s,t,'expert',list);
    const expert=g.decide(b,0,teams,'expert'),key=g.order(expert);
    // The usual candidates, the filtered moves, and a pair of each with Protect.
    const out=new Map([[key,expert]]);
    for(const p of R.wide.candidates(s,base,list))out.set(g.order(p),p);
    const plain=list.filter(p=>p.every(x=>!x.tera));
    const is=(x,f)=>x.id&&f(x);
    const status=x=>is(x,()=>R.core.Dex.moves.get(x.id).category==='Status');
    for(const p of plain)if(status(p[0])&&status(p[1]))out.set(g.order(p),p);
    const pool=[...out.values()].slice(0,60);
    const {live}=R.search(b,0,teams,{pool,stages:[[3,24],[6,10],[15,4]],keep:key,model:'spread'});
    const own=live.find(o=>o.key===key),mean=o=>o.sum/o.n;
    return {opp:opp.id,expert:key,own:+mean(own).toFixed(3),pool:pool.length,
      best:live.filter(o=>o.n>=24&&o!==own).sort((x,y)=>mean(y)-mean(x)).map(o=>[o.key,+mean(o).toFixed(3)])};
  }finally{b.destroy();}
}
if(!isMainThread&&workerData?.probe){
  const {field,dir}=workerData,list=opponents(field,dir);
  parentPort.on('message',([id,i])=>{
    let r;try{r=one(find(id),list[i],i,dir);}catch(e){r={error:String(e.message).slice(0,200)};}
    parentPort.postMessage({team:id,i,...r});
  });
}else if(require.main===module){
  const [file,dir,field,count,ids]=process.argv.slice(2),done=new Set();
  if(fs.existsSync(file))for(const l of fs.readFileSync(file,'utf8').split('\n'))if(l){const r=JSON.parse(l);done.add(r.team+'/'+r.i);}
  const jobs=[];
  for(const id of ids.split(',')){find(id);for(let i=0;i<+count;i++)if(!done.has(id+'/'+i))jobs.push([id,i]);}
  let next=0;
  for(let k=0;k<Math.min(os.availableParallelism(),jobs.length);k++){
    const w=new Worker(__filename,{workerData:{probe:true,field,dir}});
    const send=()=>next<jobs.length?w.postMessage(jobs[next++]):w.terminate();
    w.on('message',r=>{fs.appendFileSync(file,JSON.stringify(r)+'\n');send();});
    send();
  }
}
