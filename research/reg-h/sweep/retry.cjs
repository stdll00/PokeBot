'use strict';
// Test the value of deliberately hitting an already-boosted ally. The two
// primary arms make identical choices through turn one and on failed setups.
const {Dex}=require('@pkmn/sim');
const {list,entry:base}=require('./unlisted.cjs');
const {experiment}=require('./trial.cjs');
const {collect}=require('./confirm.cjs');
const {read,csv}=require('./stats.cjs');
const {explain}=require('./repeat.cjs');
const {active,counter}=require('./counter.cjs');
const {play}=require('./play.cjs');
const {pilot}=require('./tune.cjs');
const {observer,witness}=require('./witness.cjs');
const design={fresh:{n:4,series:17}};
const modes=['plain','standard','open','retry','careful','tempo','repeat'];
const pairs=[['tempo','retry'],['careful','retry'],['retry','open'],['tempo','open'],
  ['repeat','open'],['tempo','repeat'],['tempo','careful']];
function plans(){
  const rows=list();
  return ['U029','U003','U059','U135','U186','U129'].map(id=>{
    const row=rows.find(r=>r.id===id);
    if(!['shadowsneak','aquajet'].includes(row.trigger))throw Error(id);
    return {...row,selected:'tempo',modes,pairs};
  });
}
// Conservative estimate for the two physical, 40 BP, priority moves here.
// Include STAB, a critical hit, current Defense drops and rain on Aqua Jet.
function estimate(b,l,r,trigger){
  const type=Dex.moves.get(trigger).type;
  const atk=l.storedStats.atk*(1+Math.max(0,l.boosts.atk)/2);
  const def=r.storedStats.def/(1+Math.max(0,-r.boosts.def)/2);
  const rain=type==='Water'&&b.field.isWeather('raindance')?1.5:1;
  return Math.ceil((22*40*atk/def/50+2)*1.5*2*1.5*rain)+4;
}
function decide(b,p,m,leads){
  if(b.turn!==2||!leads.every((q,i)=>active(q)&&q===b.p1.active[i]))return false;
  const [l,r]=leads;
  if(r.hp<=estimate(b,l,r,p.trigger))return false;
  if(r.hasItem('weaknesspolicy'))return true;
  // Losing the item to Knock Off or an opponent is not an ally activation.
  const log=b.log;
  const move=log.findIndex(x=>x.startsWith('|move|p1a: ')&&x.includes('|'+Dex.moves.get(p.trigger).name+'|p1b: '));
  if(move<0)return false;
  let activated=false;
  for(const line of log.slice(move+1)){
    if(/^\|(move|turn|upkeep|switch|cant)\|/.test(line))break;
    if(line.startsWith('|-enditem|p1b: ')&&line.endsWith('|Weakness Policy'))activated=true;
  }
  if(!activated||m==='retry')return false;
  if(m==='careful')return true;
  if(b.field.getPseudoWeather('trickroom')||r.boosts.spe>=6)return false;
  const stage=k=>k<0?2/(2-k):1+k/2;
  const next=r.speed*stage(Math.min(6,r.boosts.spe+(r.hasAbility('weakarmor')?2:1)))/stage(r.boosts.spe);
  return b.p2.active.some(q=>active(q)&&q.speed>=r.speed&&q.speed<=next);
}
function entry(row){
  const src=base(row);
  function simulate(opp,m,seed,trace=false){
    if(!modes.includes(m))throw Error('Bad mode '+m);
    if(src.modes.includes(m))return src.simulate(opp,m,seed,trace);
    const obs=observer();
    const blue=(b,p,m,leads)=>pilot(b,p,decide(b,p,m,leads)?'repeat':'open',leads);
    return witness(play(src.p,opp,m,seed,{blue,red:counter,chosen:obs.chosen,trace}),src.p,obs.aims);
  }
  return {p:src.p,modes,simulate};
}
module.exports={design,plans,entry,decide,estimate};
if(require.main===module){
  const [phase,root,file,shards,id,board,m,k]=process.argv.slice(2);
  const rows=plans();
  if(phase==='report'){
    collect(rows,root,file,design,entry);
    const details=rows.flatMap(({id})=>{
      const d=read(root+'/fresh',id);
      return pairs.slice(0,3).flatMap(([m,ref])=>explain(d,'fresh',m,ref));
    });
    csv(details,file+'-events.csv');
  }
  else if(phase==='check'){rows.forEach(entry);console.log(rows.length,'plans',modes.length,'arms each');}
  else experiment(phase,root+'/'+phase,file,shards,id,board,m,k,rows,entry,design);
}
