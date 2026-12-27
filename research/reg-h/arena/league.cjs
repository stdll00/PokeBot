'use strict';
// Both sides use the same unmodified arena AI and the same team ordering
// as the presets. Keep the two fields separate instead of pooling win totals.
const path=require('node:path');
const fs=require('node:fs');
const {roster,duel}=require('./bench.cjs');
const {seeds}=require('../sweep/play.cjs');
const {board}=require('../sweep/field.cjs');
const {loadCSV,csv,round,interval}=require('../sweep/stats.cjs');
const teams=roster.filter(t=>!t.trigger);
const pool=()=>loadCSV(__dirname+'/../sweep/pivot-field.csv').map(board);
const settings={
  league:{level:'normal',n:8,series:33},
  pool:{level:'normal',n:2,series:34},
  elite:{level:'expert',n:8,series:35},
};
// The most recent research team is a fixed reference, outside the ranking.
const reference=roster.find(t=>t.id==='K001F');
function usage(root){
  const {Teams,Dex}=require('@pkmn/sim');
  const {snapshots,snapshot}=require('../sweep/history.cjs');
  const months=snapshots.map(([m])=>[m,snapshot(root,m)]);
  const table=teams.map(t=>{
    const [lead,mate,c,d]=Teams.unpack(t.packed).map(p=>Dex.species.get(p.species).name);
    const item={id:t.id,lead,mate,c,d};
    for(const [m,data] of months){
      item['mateGivenLead'+m]=data[lead]?.teammates[mate]??'';
      item['leadGivenMate'+m]=data[mate]?.teammates[lead]??'';
    }
    return item;
  });
  csv(table,path.join(__dirname,'league-usage.csv'));
}
function compare(root,shards){
  const sample=fixtures('pool').filter(f=>f.a===teams[0]);
  const ref=sample.map(f=>match('pool',{...f,a:reference}));
  csv(ref,path.join(__dirname,'league-reference.csv'));
  const rows=merge('pool',root,shards);
  const avg=g=>g.split('').filter(x=>x==='A').length/g.length;
  const others=[...teams,reference];
  const table=new Map(others.map(t=>[t.id,t===reference?ref:rows.filter(r=>r.a===t.id)]));
  const best=[...teams].sort((a,b)=>results(table.get(b.id),b.id).poolWin-results(table.get(a.id),a.id).poolWin)[0];
  const out=[];
  for(const t of [best,reference]){
    for(const q of others){
      if(t===q)continue;
      const games=table.get(t.id),control=table.get(q.id);
      const deltas=games.map((r,i)=>{
        if(control[i].b!==r.b)throw Error('Unmatched opponent');
        return avg(r.games)-avg(control[i].games);
      });
      out.push({team:t.id,ref:q.id,pp:round(100*deltas.reduce((a,b)=>a+b,0)/deltas.length),
        ...interval(deltas,games.map(r=>r.b))});
    }
  }
  csv(out,path.join(__dirname,'league-diffs.csv'));
  console.log(reference.id,results(ref,reference.id));
}
function finalists(){
  const results=loadCSV(__dirname+'/league-results.csv');
  const rank=key=>[...results].sort((a,b)=>b[key]-a[key]||a.id.localeCompare(b.id)).map(r=>r.id);
  const picks=new Set([...rank('leagueWin').slice(0,3),...rank('poolWin')]);
  return [...picks].slice(0,6).map(id=>teams.find(t=>t.id===id));
}
function fixtures(phase){
  const other=phase==='pool'?pool():null;
  const list=phase==='elite'?finalists():teams;
  const pairs=[];
  for(const [i,a] of list.entries()){
    for(const [j,b] of (other||list).entries()){
      if(!other&&i>=j)continue;
      // All candidates meet each synthetic opponent on the same seeds.
      pairs.push({a,b,index:other?j:pairs.length});
    }
  }
  return pairs;
}
function match(phase,{a,b,index}){
  const {level,n,series}=settings[phase];
  const record={phase,a:a.id,b:b.id,games:''};
  for(const [k,seed] of seeds(series,index,n).entries()){
    const flipped=k%2===1;
    const [winner,turn]=duel(flipped?[b,a]:[a,b],[level,level],seed);
    if(winner==='draw'&&turn>=60)throw Error('Turn cap '+a.id+' / '+b.id);
    record.games+=winner==='draw'?'D':winner===(flipped?'P2':'P1')?'A':'B';
  }
  return record;
}
function run(phase,root,shard,shards){
  fs.mkdirSync(root,{recursive:true});
  const rows=[];
  for(const [i,pair] of fixtures(phase).entries()){
    if(i%shards!==shard)continue;
    rows.push(match(phase,pair));
    if(rows.length%100===0)console.log(phase,shard,rows.length);
  }
  csv(rows,path.join(root,phase+'-'+shard+'.csv'));
}
function merge(phase,root,shards){
  const rows=Array.from({length:shards},(_,i)=>loadCSV(path.join(root,phase+'-'+i+'.csv')));
  const pairs=fixtures(phase);
  if(rows.flat().length!==pairs.length)throw Error('Wrong match count');
  return pairs.map(({a,b},i)=>{
    const r=rows[i%shards][Math.floor(i/shards)];
    if(!r||r.phase!==phase||r.a!==a.id||r.b!==b.id||r.games.length!==settings[phase].n||/[^ABD]/.test(r.games)){
      throw Error('Mismatched pair '+i);
    }
    return r;
  });
}
function results(rows,id){
  let win=0,draw=0,played=0,up=0,down=0;
  for(const {a,b,games} of rows){
    if(a!==id&&b!==id)continue;
    const side=a===id?'A':'B';
    let score=0;
    for(const result of games){
      played++;win+=result===side;draw+=result==='D';
      score+=result===side?1:result==='D'?0:-1;
    }
    up+=score>0;down+=score<0;
  }
  const prefix=rows[0].phase;
  return {[prefix+'Win']:win,[prefix+'Draw']:draw,[prefix+'N']:played,[prefix+'Rate']:round(100*win/played),
    [prefix+'Up']:up,[prefix+'Down']:down};
}
function report(phases,root,shards){
  const data=phases.map(phase=>merge(phase,root,shards));
  const elite=phases.includes('elite');
  const list=elite?finalists():teams;
  const summary=list.map(({id,title})=>Object.assign({id,title},...data.map(d=>results(d,id))));
  const key=elite?'eliteWin':'poolWin';
  summary.sort((a,b)=>b[key]-a[key]||a.id.localeCompare(b.id));
  const file=path.join(__dirname,elite?'elite':'league');
  csv(summary,file+'-results.csv');
  csv(data.flat(),file+'-games.csv');
  console.table(summary);
}
module.exports={fixtures,match,teams,finalists,results,settings};
if(require.main===module){
  const [phase,root,index,count]=process.argv.slice(2);
  if(!root)throw Error('Specify the working directory');
  if(phase==='usage')usage(root);
  else if(Object.hasOwn(settings,phase)){
    const shard=Number(index??0),shards=Number(count??1);
    if(!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error('Invalid shard');
    run(phase,root,shard,shards);
  }else{
    const shards=Number(index??1);
    if(!Number.isInteger(shards)||shards<1)throw Error('Invalid shard count');
    if(phase==='compare')compare(root,shards);
    else if(phase==='report')report(['league','pool'],root,shards);
    else if(phase==='final')report(['elite'],root,shards);
    else throw Error('Unknown phase '+phase);
  }
}
