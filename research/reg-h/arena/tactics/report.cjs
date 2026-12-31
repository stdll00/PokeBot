'use strict';
// Turn the saved games into the tables behind ../ROOM.md.
//   node report.cjs <dir with the .jsonl files of study.cjs>
const fs=require('node:fs');
const path=require('node:path');
const {load}=require('./run.cjs');
const {csv,interval}=require('../../sweep/stats.cjs');
const out=name=>path.join(__dirname,'..',name);
const names={psyLuna:'TR01'};
const label=arm=>arm.replace(/^psyLuna(?=\/|$)/,k=>names[k]);
const round=v=>Math.round(v*100)/100;
const order=['base','screen','shortlist','openings','tempo','check','variants','partners','final','fixed','answer'];
function groups(rows){
  const by=new Map();
  for(const r of rows){if(!by.has(r.arm))by.set(r.arm,[]);by.get(r.arm).push(r);}
  return by;
}
// Same opponent, seat and seed; intervals resample whole opponents.
function diff(by,a,b){
  if(!by.has(a)||!by.has(b))return null;
  const key=r=>r.field+r.i,other=new Map(by.get(b).map(r=>[key(r),r]));
  const list=by.get(a).filter(r=>other.has(key(r)));
  const d=list.map(r=>r.win-other.get(key(r)).win);
  const {low,high}=interval(d,list.map(r=>r.opp));
  return {plan:label(a),control:label(b),n:list.length,plan_wins:list.reduce((s,r)=>s+r.win,0),control_wins:list.reduce((s,r)=>s+other.get(key(r)).win,0),
    points:round(100*d.reduce((s,v)=>s+v,0)/d.length),low,high};
}
function main(dir){
  const results=[],diffs=[],games=[];
  for(const stage of order){
    const file=path.join(dir,stage+'.jsonl');
    if(!fs.existsSync(file)){console.error('No '+stage);continue;}
    const rows=load(file),by=groups(rows);
    if(rows.some(r=>r.error))throw Error(stage+': a game failed');
    for(const [arm,l] of by)for(const field of [...new Set(l.map(r=>r.field))]){
      const g=l.filter(r=>r.field===field),{low,high}=interval(g.map(r=>r.win),g.map(r=>r.opp));
      const win=g.reduce((s,r)=>s+r.win,0);
      results.push({stage,field,arm:label(arm),n:g.length,win,rate:round(100*win/g.length),low,high,turns:round(g.reduce((s,r)=>s+r.turn,0)/g.length)});
    }
    const pairs=[];
    for(const arm of by.keys()){
      const [id,mode]=arm.split('/');
      if(!mode&&by.has(id+'/expert'))pairs.push([id,id+'/expert']);
      if(!mode&&by.has(id+'/plain'))pairs.push([id,id+'/plain']);
      if(mode==='T1'){pairs.push([arm,id+'/expert'],[arm,id+'/T1protect'],[id,arm]);if(by.has('ref-swift'))pairs.push([arm,'ref-swift']);}
      if(mode?.startsWith('never'))pairs.push([id,arm]);
      if(!mode&&names[id])for(const ref of ['ref-swift','ref-double','ref-SB06'])pairs.push([id,ref]);
      if(stage==='openings'&&mode)pairs.push([arm,id]);
      if(mode==='foefix'&&names[id])pairs.push([arm,'ref-swift/foefix']);
      if(arm.endsWith('/T1/foefix'))pairs.push([arm,'ref-swift/foefix']);
    }
    for(const [a,b] of pairs){const d=diff(by,a,b);if(d)diffs.push({stage,...d});}
    if(['check','final','fixed','answer'].includes(stage))for(const r of rows.sort((x,y)=>x.arm<y.arm?-1:x.arm>y.arm?1:x.i-y.i))
      games.push({stage,arm:label(r.arm),index:r.i,opp:r.opp,side:r.side+1,win:r.win,turn:r.turn});
  }
  // Two AI settings against each other (swap.cjs), if those games are there.
  const file=path.join(dir,'swap.jsonl');
  if(fs.existsSync(file)){
    const by=new Map();
    for(const r of load(file)){if(!by.has(r.name))by.set(r.name,new Map());const m=by.get(r.name);if(!m.has(r.i))m.set(r.i,[]);m.get(r.i).push(r);}
    csv([...by].map(([name,m])=>{
      const pairs=[...m.values()].filter(l=>l.length===2).map(l=>(l[0].win+l[1].win)/2),n=pairs.length;
      const mean=pairs.reduce((a,v)=>a+v,0)/n,half=1.96*Math.sqrt(pairs.reduce((a,v)=>a+(v-mean)**2,0)/(n-1)/n);
      return {name,games:2*n,win:2*pairs.reduce((a,v)=>a+v,0),rate:round(100*mean),low:round(100*(mean-half)),high:round(100*(mean+half))};
    }),out('room-ai.csv'));
  }
  csv(results,out('room-results.csv'));csv(diffs,out('room-diffs.csv'));csv(games,out('room-games.csv'));
  return {results,diffs};
}
module.exports={diff,groups,main};
if(require.main===module){
  const {results,diffs}=main(process.argv[2]);
  for(const r of results.filter(r=>['check','final','fixed','answer'].includes(r.stage)))console.log(r.stage,r.arm,r.win+'/'+r.n,r.rate,r.low+'-'+r.high);
  for(const r of diffs.filter(r=>['check','final','fixed','answer'].includes(r.stage)))console.log(r.stage,r.plan,'-',r.control,r.points,'('+r.low+' to '+r.high+')');
}
