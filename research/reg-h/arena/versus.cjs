'use strict';
// Head-to-head strength: the AI in docs/game.js against a frozen copy in
// arena/baseline/game.js. Every game is played twice with the same teams,
// seats and seed, swapping only which AI controls which side. Team and seat
// advantages cancel, and two identical AIs score exactly 50%.
//
//   node arena/versus.cjs [pairs=192] [level=expert] [--if-changed] [--tuning='{"extra":2}']
//
// --tuning passes search options to the current AI only (see docs/game.js).
// To accept a new AI as the reference, copy docs/game.js over the baseline.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const files={current:path.resolve(__dirname,'../../../docs/game.js'),baseline:path.join(__dirname,'baseline/game.js')};
const turnLimit=60;
let cached,tuning={};
function load(){
  if(cached)return cached;
  const core=require('./core.cjs');
  const {roster}=require('./bench.cjs');
  cached={core,opponents:roster.filter(t=>!t.trigger),
    current:require(files.current)(core,tuning),baseline:require(files.baseline)(core)};
  return cached;
}
// Pair i: all 552 ordered pairs of the 24 opponent teams before repeating.
function teamsFor(i,opponents){
  const n=opponents.length,a=i%n,block=Math.floor(i/n);
  const k=1+(block*7)%(n-1);
  return [opponents[a],opponents[(a+k)%n]];
}
// Plays one game; ais[s] decides for side s. Returns 1, 0 or 0.5 for P1.
function game(teams,seed,ais,level,times){
  const b=ais[0].start(teams,seed);
  try{
    let steps=0;
    while(!b.ended&&b.turn<turnLimit){
      if(++steps>4*turnLimit)throw Error('No progress');
      const plans=ais.map((ai,s)=>{
        const t=performance.now();
        let plan;
        // An AI that throws stops a real game, so it forfeits here.
        try{plan=ai.decide(b,s,teams,level);}
        catch(err){
          if(times)times.crashes[ai===load().current?'current':'baseline']++;
          throw Object.assign(err,{forfeit:s});
        }
        if(plan&&times)times.ms[ai===load().current?'current':'baseline'].push(performance.now()-t);
        return plan;
      });
      ais[0].resolve(b,plans);
    }
    return b.winner==='P1'?1:b.winner==='P2'?0:.5;
  }catch(err){
    if(err.forfeit===undefined)throw err;
    return err.forfeit===0?0:1;
  }finally{b.destroy();}
}
// Score for the current AI over both games of pair i: 0, 0.5, 1, 1.5 or 2.
function pair(i,level='expert',ais,times){
  const env=load(),[x,y]=ais||[env.current,env.baseline];
  const teams=teamsFor(i,env.opponents),seed=[71,9,i,2027];
  return game(teams,seed,[x,y],level,times)+(1-game(teams,seed,[y,x],level,times));
}
const newTimes=()=>({ms:{current:[],baseline:[]},crashes:{current:0,baseline:0}});
function quantile(list,q){
  const s=list.toSorted((a,b)=>a-b);
  return s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:0;
}
function summarize(scores,times){
  const n=scores.length,d=scores.map(s=>s-1);
  const mean=d.reduce((a,b)=>a+b,0)/n;
  const sd=Math.sqrt(d.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,n-1));
  const half=1.96*sd/Math.sqrt(n);
  const points=scores.reduce((a,b)=>a+b,0);
  const pct=v=>(50+50*v).toFixed(1)+'%';
  return {games:2*n,points,mean,clearlyWorse:mean+half<0,rate:pct(mean),low:pct(mean-half),high:pct(mean+half),
    better:d.filter(v=>v>0).length,worse:d.filter(v=>v<0).length,
    crashes:times.crashes||{current:0,baseline:0},
    ms:Object.fromEntries(Object.entries(times.ms||{}).map(([k,v])=>[k,{median:quantile(v,.5),p95:quantile(v,.95),max:quantile(v,1)}]))};
}
function report(r,level){
  const f=v=>v.toFixed(0);
  return [`### 現在のAI 対 基準AI（${level}、${r.games}戦）`,'',
    `| 項目 | 値 |`,'|---|---:|',
    `| 現在のAIの勝ち点 | ${r.points}/${r.games} |`,
    `| 勝率（95%区間） | ${r.rate}（${r.low}〜${r.high}） |`,
    `| 組の勝ち越し / 負け越し | ${r.better} / ${r.worse} |`,
    `| 途中で止まった回数（現在 / 基準、負け扱い） | ${r.crashes.current} / ${r.crashes.baseline} |`,
    ...Object.entries(r.ms).map(([k,v])=>`| ${k==='current'?'現在':'基準'}AIの思考時間 中央値 / 95% / 最大 | ${f(v.median)} / ${f(v.p95)} / ${f(v.max)} ms |`)].join('\n');
}
async function main(){
  const args=process.argv.slice(2).filter(a=>!a.startsWith('--'));
  const pairs=+(args[0]||192),level=args[1]||'expert';
  const option=process.argv.find(a=>a.startsWith('--tuning='));
  if(option)tuning=JSON.parse(option.slice(9));
  if(process.argv.includes('--if-changed')&&fs.readFileSync(files.current,'utf8')===fs.readFileSync(files.baseline,'utf8')){
    console.log('docs/game.js is identical to the baseline; skipped.');
    return;
  }
  const workers=Math.min(os.availableParallelism(),pairs);
  const parts=await Promise.all(Array.from({length:workers},(_,w)=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{w,workers,pairs,level,tuning}});
    worker.once('message',resolve);worker.once('error',reject);
  })));
  const scores=new Array(pairs),times=newTimes();
  for(const p of parts){
    for(const [i,s] of p.scores)scores[i]=s;
    for(const k of ['current','baseline']){
      times.ms[k].push(...p.times.ms[k]);
      times.crashes[k]+=p.times.crashes[k];
    }
  }
  const r=summarize(scores,times),text=report(r,level+(option?' '+JSON.stringify(tuning):''));
  console.log(text);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,text+'\n');
  if(r.clearlyWorse){console.error('The current AI is clearly weaker than the baseline.');process.exitCode=1;}
}
if(!isMainThread&&workerData){
  const {w,workers,pairs,level}=workerData,scores=[],times=newTimes();
  tuning=workerData.tuning;
  for(let i=w;i<pairs;i+=workers)scores.push([i,pair(i,level,undefined,times)]);
  parentPort.postMessage({scores,times});
}else if(require.main===module){
  main().catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={pair,teamsFor,summarize,load};
