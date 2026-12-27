'use strict';
const path=require('node:path');
const {loadCSV,csv}=require('./stats.cjs');
const {checked}=require('./lab.cjs');
const {observed}=require('./assay.cjs');
const {collect}=require('./confirm.cjs');
const {field}=require('./field.cjs');
const {experiment}=require('./trial.cjs');
const {list,entry,design}=require('./pivot.cjs');
const {events}=require('./handoff-report.cjs');
const confirmation={wide:design.wide,hard:design.hard};

function screen(root,file){
  const best=[],all=[],boards=field('tune').map(b=>b.id);
  for(const r of list()){
    const {id,left,right,peak,band,trigger,type,both}=r;
    const d=checked(path.join(root,'tune'),id,boards,entry(r).modes,design.tune.n,design.tune.series);
    for(const mode of d.modes){
      const row={id,left,right,peak,band,trigger,type,both,...observed(d,mode)};
      all.push(row);
      if(mode==='pivot')best.push(row);
    }
  }
  best.sort((a,b)=>b.romance-a.romance||b.win-a.win);
  csv(best,file+'.csv');csv(all,file+'-modes.csv');
  console.log(all.reduce((s,r)=>s+r.n,0),'games',all.reduce((s,r)=>s+r.other,0),'unresolved');
}
function select(screenFile){
  const ordered=loadCSV(screenFile).filter(r=>+r.minPP>0);
  const out=[];
  function pick(rows,why){
    const row=rows.find(r=>!out.some(p=>p.right===r.right));
    if(!row)return;
    const {id,left,right}=row;
    out.push({id,left,right,why});
  }
  const unlisted=ordered.filter(r=>r.band==='unlisted');
  pick(unlisted,'unlisted-score');
  pick(unlisted,'unlisted-score');
  pick(ordered,'score');
  pick([...ordered].sort((a,b)=>b.win-a.win),'wins');
  return out;
}
function plans(){
  const data=list();
  return loadCSV(__dirname+'/pivot-confirm.csv').map(r=>{
    const plan=data.find(p=>r.id===p.id&&r.left===p.left&&r.right===p.right);
    if(!plan)throw Error('Missing '+r.id);
    return {...plan,selected:'pivot',bench:'copy',modes:['plain','standard','pivot','scrappy','enemy'],
      pairs:[['pivot','scrappy'],['pivot','enemy']]};
  });
}
module.exports={screen,select,plans,confirmation};
if(require.main===module){
  const [phase,root,file,shards,ids,board,m,k]=process.argv.slice(2);
  if(phase==='screen')screen(root,file);
  else if(phase==='select')csv(select(root),file);
  else if(phase==='report'){
    collect(plans(),root,file,confirmation,entry);
    // The handoff report is also usable for the lower-bit, shared events.
    events(plans(),path.join(root,'wide'),file+'-events.csv');
  }else experiment(phase,path.join(root,phase),file,shards,ids,board,m,k,plans(),entry,confirmation);
}
