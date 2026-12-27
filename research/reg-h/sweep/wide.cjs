'use strict';
// Retest all three unlisted plans, unchanged, on a larger opponent pool.
// For J001 compare immediate Explosion against a team-sheet rule.
const path=require('node:path');
const {Dex}=require('@pkmn/sim');
const {active,counter}=require('./counter.cjs');
const {play}=require('./play.cjs');
const {observer}=require('./witness.cjs');
const {experiment}=require('./trial.cjs');
const {collect}=require('./confirm.cjs');
const {metrics}=require('./handoff-report.cjs');
const {plans:chosen}=require('./handoff-check.cjs');
const lib=require('./handoff.cjs');
const design={wide:{n:2,series:21}};
function plans(){
  return chosen(path.join(__dirname,'handoff-confirm.csv'))
    .filter(p=>p.band==='unlisted'||p.id==='J001')
    .map(p=>p.id==='J001'?{...p,selected:'pick',modes:['plain','standard','hit','blast','pick'],
      pairs:[['pick','blast'],['pick','hit'],['blast','hit']]}:
      {...p,modes:['plain','standard',p.selected],pairs:[]});
}
function opening(foes){
  const resist=t=>!Dex.getImmunity('Normal',t)||Dex.getEffectiveness('Normal',t)<0;
  return foes.length===2&&!foes.some(q=>resist(q)||resist([q.teraType])||
    q.hasAbility('damp')||q.moveSlots.some(m=>m.id==='wideguard'))?'blast':'hit';
}
function entry(row){
  const src=lib.entry(row),p=src.p;
  const blue=(b,p,m,leads)=>lib.guide(b,p,b.turn===1?opening(b.p2.active.filter(active)):'hit',leads);
  function simulate(opp,m,seed,trace=false){
    if(!row.modes.includes(m))throw Error('Undeclared arm '+m);
    if(m!=='pick')return src.simulate(opp,m,seed,trace);
    const obs=observer();
    const game=play(p,opp,m,seed,{trace,blue,red:counter,chosen:obs.chosen});
    return lib.measure(game,p,obs.aims);
  }
  return {p,modes:row.modes,simulate};
}
module.exports={plans,entry,opening,design};
if(require.main===module){
  const [phase,root,file,shards,id,board,m,k]=process.argv.slice(2);
  const rows=plans();
  if(phase==='check'){
    rows.forEach(entry);
    console.log(rows.map(r=>[r.id,r.selected,r.modes.length]));
  }else if(phase==='report')collect(rows,root,file,design,entry,metrics);
  else experiment(phase,path.join(root,phase),file,shards,id,board,m,k,rows,entry,design);
}
