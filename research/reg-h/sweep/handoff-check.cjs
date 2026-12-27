'use strict';
// Additional controls for a fixed selection of J plans.
const path=require('node:path');
const {loadCSV}=require('./stats.cjs');
const {paste}=require('./catalog.cjs');
const {experiment,revised}=require('./trial.cjs');
const {collect}=require('./confirm.cjs');
const {metrics,events}=require('./handoff-report.cjs');
const lib=require('./handoff.cjs');
const {play}=require('./play.cjs');
const {observer}=require('./witness.cjs');
const {counter}=require('./counter.cjs');
const design={fresh:lib.design.fresh,hard:lib.design.hard};
function plans(src){
  const records=lib.list();
  const seen=new Set();
  return loadCSV(src).map(r=>{
    const original=records.find(x=>x.id===r.id);
    if(!original||seen.has(r.id)||r.left!==original.left||r.right!==original.right)throw Error('Check '+r.id);
    seen.add(r.id);
    const modes=r.modes.split('|'),pairs=r.pairs.split('|').map(x=>x.split('/'));
    if(new Set(modes).size!==modes.length||![r.selected,'plain','standard','hit'].every(m=>modes.includes(m))||
        pairs.some(p=>p.length!==2||p[0]===p[1]||!p.every(m=>modes.includes(m))))throw Error('Check arms '+r.id);
    return {...original,selected:r.selected,modes,pairs};
  });
}
function entry(row){
  const src=lib.entry(row),{p}=src;
  if(!src.modes.includes(row.selected))throw Error('Unscreened arm '+row.id);
  const variants=new Map();
  for(const m of row.modes){
    if(src.modes.includes(m))continue;
    if(m==='noTrait'&&p.other)variants.set(m,revised(p,t=>{t[1].ability=p.other;}));
    else if(m==='noBerry'&&p.trigger==='fling')variants.set(m,revised(p,t=>{t[0].item='Cheri Berry';}));
    else if(m==='scrappy'&&!p.burst)variants.set(m,revised(p,t=>{t[2].ability='Scrappy';}));
    else if((m==='cash'&&!p.burst)||(m==='solo'&&p.burst))variants.set(m,p);
    // Bring Politoed in first, while a third ally can still escape the countdown.
    else if(p.burst&&['rainFirst','singFirst'].includes(m)){
      variants.set(m,revised(p,t=>{[t[2],t[3]]=[t[3],t[2]];}));
    }
    else throw Error('No comparison '+row.id+' '+m);
  }
  function simulate(opp,m,seed,trace=false){
    if(!row.modes.includes(m))throw Error('Undeclared mode '+m);
    if(!variants.has(m))return src.simulate(opp,m,seed,trace);
    const plan=variants.get(m),obs=observer();
    const instruction=({solo:'solo',cash:'cash',rainFirst:'blast',singFirst:'song'})[m]||row.selected;
    const game=play(plan,opp,instruction,seed,{trace,blue:lib.guide,red:counter,chosen:obs.chosen});
    return lib.measure(game,plan,obs.aims);
  }
  return {p,modes:row.modes,simulate};
}
module.exports={plans,entry,design};
if(require.main===module){
  const [src,phase,root,file,shards,id,board,m,k]=process.argv.slice(2);
  const rows=plans(src);
  if(phase==='check'){
    rows.forEach(entry);
    console.log(rows.length,'plans',rows.reduce((s,r)=>s+r.modes.length,0),'arms');
  }else if(phase==='report'){
    collect(rows,root,file,design,entry,metrics);
    events(rows,path.join(root,'fresh'),file+'-events.csv');
  }
  else if(phase==='paste')console.log(paste(entry(rows.find(r=>r.id===root)).p.team));
  else experiment(phase,path.join(root,phase),file,shards,id,board,m,k,rows,entry,design);
}
