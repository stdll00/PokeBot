'use strict';
// Holdouts for U (missing usage), R (crit and pass) and B (explosions).
const path=require('node:path');
const {loadCSV,csv}=require('./stats.cjs');
const {paste}=require('./catalog.cjs');
const {sources,observed,pair}=require('./assay.cjs');
const {revised,experiment}=require('./trial.cjs');
const {field}=require('./field.cjs');
const {checked}=require('./lab.cjs');
const {slices}=require('./trial-report.cjs');
const {pilot}=require('./tune.cjs');
const {counter,active}=require('./counter.cjs');
const {play}=require('./play.cjs');
const {observer,witness}=require('./witness.cjs');
const libraries={U:sources.unlisted.module,R:sources.relay.module,B:sources.blast.module};
const settings={final:{n:8,series:13},hard:{n:16,series:14}};
const extra=['careful','speed','scrappy','quiet','bare'];
function list(file){
  const rows=loadCSV(file),seen=new Set();
  return rows.map(row=>{
    const lib=libraries[row.id[0]];
    const origin=lib.list().find(p=>p.id===row.id);
    if(seen.has(row.id)||!origin||origin.left!==row.left||origin.right!==row.right)throw Error('Bad plan '+row.id);
    seen.add(row.id);
    const modes=row.modes.split('|'),pairs=row.pairs.split('|').map(k=>k.split('/'));
    if(new Set(modes).size!==modes.length||!modes.includes(row.selected)||!modes.includes('plain')||
       !modes.includes('standard')||pairs.some(([a,b])=>!modes.includes(a)||!modes.includes(b)||a===b)){
      throw Error('Check policy slots '+row.id);
    }
    return {...origin,...row,modes,pairs};
  });
}
// Only for the Ghost-type Shadow Sneak leads into Psychic Dudunsparce.
// Upper estimate includes a critical hit and ignores adverse Attack drops.
// It does not use the incoming random roll or know the opponent's commands.
function takeSecond(b,leads,mode){
  if(b.turn!==2||!leads.every((q,i)=>active(q)&&b.p1.active[i]===q))return false;
  const [l,r]=leads;
  const def=r.storedStats.def;
  const atk=l.storedStats.atk*(1+Math.max(0,l.boosts.atk)/2);
  const estimate=Math.ceil((22*40*atk/def/50+2)*1.5*2*1.5)+3;
  if(r.hp<=estimate)return false;
  if(mode==='careful'||r.hasItem('weaknesspolicy'))return true;
  if(b.field.getPseudoWeather('trickroom'))return false;
  return b.p2.active.some(t=>active(t)&&t.speed>=r.speed);
}
function additional(p,selected) {
  const plans=new Map();
  for(const mode of p.confirmModes.filter(m=>extra.includes(m))) {
    const usable=mode==='careful'||mode==='speed';
    if(usable&&!(p.trigger==='shadowsneak'&&p.right==='Dudunsparce'))throw Error('Wrong trigger for '+mode);
    const plan=usable?p:revised(p,team=>{
      if(mode==='scrappy'){
        if(team[2].species!=='Flamigo')throw Error('No Costar');
        team[2].ability='Scrappy';
      } else if(mode==='quiet')team[1].ability='Serene Grace';
      else if(mode==='bare')team[1].item='Life Orb';
    });
    plans.set(mode,plan);
  }
  return (opponent,mode,seed,trace=false)=>{
    const plan=plans.get(mode);
    const obs=observer();
    const blue=(b,which,m,leads)=>{
      const trial=['careful','speed'].includes(m)?(takeSecond(b,leads,m)?'repeat':'open'):selected;
      return pilot(b,which,trial,leads);
    };
    const game=play(plan,opponent,mode,seed,{blue,red:counter,trace,chosen:obs.chosen});
    return witness(game,plan,obs.aims);
  };
}
function entry(row) {
  const {id,modes,selected}=row,lib=libraries[id[0]];
  const source=lib.entry(row);
  const effects=id.startsWith('U')?additional({...source.p,confirmModes:modes},selected):undefined;
  if(!source.modes.includes(selected)||modes.some(k=>!source.modes.includes(k)&&!(effects&&extra.includes(k)))){
    throw Error('Missing policy '+id+' '+source.modes);
  }
  function simulate(opp,m,seed,trace=false){
    if(!modes.includes(m))throw Error('Undeclared arm '+m);
    if(effects&&extra.includes(m))return effects(opp,m,seed,trace);
    return source.simulate(opp,m,seed,trace);
  }
  return {p:source.p,modes,simulate};
}
function collect(rows,root,file,design=settings,prepare=entry,metrics=observed) {
  const best=[],modes=[],pairs=[],sub=[];
  for(const [phase,{n,series}] of Object.entries(design)) {
    const boards=field(phase);
    let battles=0,other=0;
    for(const row of rows) {
      const {id,left,right,selected,band,peak}=row;
      const tag={id,phase,left,right,band,peak,bench:row.bench||row.style,trigger:row.trigger||prepare(row).p.trigger};
      const d=checked(path.join(root,phase),id,boards.map(b=>b.id),row.modes,n,series);
      const all=d.modes.map(m=>({...tag,...metrics(d,m)}));
      const primary=all.find(a=>a.mode===selected);
      modes.push(...all);best.push(primary);
      sub.push(...slices(d,selected,boards,phase));
      for(const ref of ['plain','standard'])pairs.push({...tag,...pair(d,[selected,ref],true)});
      for(const key of row.pairs)pairs.push({...tag,...pair(d,key,true)});
      for(const r of all){battles+=r.n;other+=r.other;}
    }
    console.log(phase,battles,'games',other,'unresolved');
  }
  best.sort((a,b)=>a.phase.localeCompare(b.phase)||b.romance-a.romance);
  for(const [k,rows] of [['',best],['-modes',modes],['-pairs',pairs],['-splits',sub]])csv(rows,file+k+'.csv');
}
module.exports={list,entry,settings,collect,takeSecond};
if(require.main===module) {
  const args=process.argv.slice(2);
  const reduced=args[0]==='--short';
  if(reduced)args.shift();
  const design=reduced?{final:{n:4,series:15},hard:{n:8,series:16}}:settings;
  const [src,phase,dir,shard,shards,ids,board,m,rep]=args;
  const rows=list(src);
  if(phase==='check'){
    for(const row of rows)entry(row);
    console.log(rows.length,'plans',rows.reduce((s,r)=>s+r.modes.length,0),'arms');
  }else if(phase==='report')collect(rows,dir,shard,design);
  else if(phase==='paste')console.log(paste(entry(rows.find(r=>r.id===dir)).p.team));
  else experiment(phase,path.join(dir,phase),shard,shards,ids,board,m,rep,rows,entry,design);
}
