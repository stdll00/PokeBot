'use strict';
const path=require('node:path');
const {keys,has,extraKeys}=require('./events.cjs');
const {list}=require('./teams.cjs');
const {comparisons}=require('./comparisons.cjs');
const {schedules}=require('./field.cjs');
const {read,check}=require('./run.cjs');
const {settings}=require('./play.cjs');
const {csv}=require('./usage.cjs');
const {random}=require('./rules.cjs');

const round=x=>Number(x.toFixed(2));
const winName=k=>'win'+k[0].toUpperCase()+k.slice(1);
const awards={blast:10,double:5,song:5,perish:10,multi:5,twice:10,active:5,chain:10,recipe:5,finish:5,helped:5};
const draws=3000;
const bootstrap=new Map();
function interval(diffs,n){
  // All seeds and both styles of one opponent stay together. Reuse the same
  // resamples for every contrast over a particular number of opponents.
  const size=diffs.length;
  if(!bootstrap.has(size)){
    const rng=random([2015,76,95,93]);
    bootstrap.set(size,Uint32Array.from({length:draws*size},()=>rng.draw(size)));
  }
  const sampled=bootstrap.get(size);
  const results=[];
  for(let index=0;index<sampled.length;){
    let delta=0;
    for(let k=0;k<size;k++)delta+=diffs[sampled[index++]];
    results.push(100*delta/n);
  }
  results.sort((a,b)=>a-b);
  return {blocks:size,low:round(results[Math.floor(draws*.025)]),high:round(results[Math.floor(draws*.975)])};
}
function compare(d,mode,ref,intervals=false) {
  const i=d.modes.indexOf(mode),j=d.modes.indexOf(ref);
  if(i<0||j<0)throw Error(d.id+' missing '+mode+' or '+ref);
  let n=0,win=0,refWin=0,gain=0,loss=0,activeGain=0,chainGain=0,recipeGain=0,finishGain=0;
  const profiles=[0,1].map(()=>({n:0,a:0,b:0}));
  const diffs=d.games.map(rows=>{
    let diff=0;
    for(const [k,row] of rows.entries()){
      const v=row[i],a=v&1,b=row[j]&1;
      const style=profiles[k%2];
      style.n++;style.a+=a;style.b+=b;
      n++;win+=a;refWin+=b;diff+=a-b;
      if(a>b) {
        gain++;
        if(has(v,'active'))activeGain++;
        if(has(v,'chain'))chainGain++;
        if(has(v,'recipe'))recipeGain++;
        if(has(v,'finish'))finishGain++;
      }
      if(a<b)loss++;
    }
    return diff;
  });
  if(gain-loss!==win-refWin||profiles.some(s=>!s.n))throw Error(d.id+' invalid comparison');
  const [normal,aware]=profiles.map(q=>({n:q.n,win:q.a,base:q.b,pp:round(100*(q.a-q.b)/q.n)}));
  return {id:d.id,mode,ref,n,refWin,win,rate:round(100*win/n),liftPP:round(100*(win-refWin)/n),gain,loss,
    activeGain,chainGain,recipeGain,finishGain,up:diffs.filter(x=>x>0).length,down:diffs.filter(x=>x<0).length,
    normalN:normal.n,normalWin:normal.win,normalRef:normal.base,normalPP:normal.pp,
    awareN:aware.n,awareWin:aware.win,awareRef:aware.base,awarePP:aware.pp,
    ...(intervals?interval(diffs,n):{})};
}
function events(d,mode) {
  const i=d.modes.indexOf(mode);
  if(i<0)throw Error('Missing '+mode);
  const counts={other:0,helped:0,winHelped:0};
  const tracked=keys.slice(2).concat(extraKeys);
  for(const k of tracked){counts[k]=0;counts[winName(k)]=0;}
  for(const row of d.games.flat()){
    const v=row[i],w=v&1;
    if(has(v,'other'))counts.other++;
    for(const k of tracked)if(has(v,k)){
      counts[k]++;
      counts[winName(k)]+=w;
    }
    if(has(v,'assist')&&has(v,'active')){counts.helped++;counts.winHelped+=w;}
  }
  return counts;
}
function points(win,n,base,e,w=awards) {
  const bonus=Object.entries(w).reduce((v,[k,weight])=>v+e[winName(k)]*weight,0);
  return {bonus:round(bonus/n),romance:round((5*win+30*(win-base)+bonus)/n)};
}
function summarize(d,mode,extra={},refs=['plain','standard'],w=awards) {
  const a=compare(d,mode,refs[0]),b=compare(d,mode,refs[1]);
  const {n,win,rate}=a;
  const counts=events(d,mode);
  const strongest=a.refWin>=b.refWin?a:b;
  const {gain,loss,activeGain,recipeGain,finishGain}=strongest;
  return {id:d.id,...extra,mode,n,win,rate,plain:a.refWin,standard:b.refWin,liftPP:a.liftPP,altPP:b.liftPP,
    minPP:strongest.liftPP,stronger:strongest.ref,gain,loss,activeGain,recipeGain,finishGain,
    normalPP:Math.min(a.normalPP,b.normalPP),awarePP:Math.min(a.awarePP,b.awarePP),
    ...points(win,n,strongest.refWin,counts,w),...counts};
}
function report(dir,plans,boards,cfg,options={}) {
  const primary=[],modes=[],pairs=[];
  for(const p of plans){
    const d=check(read(path.join(dir,p.id+'.json')),p.id,p.modes,boards,cfg.n,cfg.series);
    const tag=options.tag?options.tag(p):{family:p.family};
    const all=p.modes.map(m=>summarize(d,m,tag,options.refs,options.weights));
    const selected=options.choose?options.choose(p,all):p.selected;
    const chosen=all.find(r=>r.mode===selected);
    if(!chosen)throw Error('No primary for '+p.id);
    primary.push(chosen);
    modes.push(...all);
    for(const [m,ref] of (options.comparisons||comparisons)(p,selected)) {
      pairs.push(compare(d,m,ref,options.intervals!==false));
    }
  }
  primary.sort((a,b)=>b.romance-a.romance||b.minPP-a.minPP);
  return {primary,modes,pairs};
}
function save({primary,modes,pairs},file){
  console.log(primary.length,'plans',modes.length,'policies',modes.reduce((s,r)=>s+r.n,0),'games',
    modes.reduce((s,r)=>s+r.other,0),'unresolved');
  csv(primary,file+'.csv');
  csv(modes,file+'-modes.csv');
  if(pairs.length)csv(pairs,file+'-pairs.csv');
}
function boardNames(phase){return schedules().filter(f=>f.phase===phase).map(f=>f.id);}
module.exports={round,winName,awards,interval,compare,events,points,summarize,report,save,boardNames};
if(require.main===module){
  const [phase,dir,file,ids]=process.argv.slice(2);
  const plans=list().filter(p=>!ids||ids.split(',').includes(p.id));
  save(report(dir,plans,boardNames(phase),settings[phase]),file);
}
