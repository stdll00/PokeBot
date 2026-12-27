'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {PRNG,Teams,toID}=require('@pkmn/sim');
const {csv,loadCSV,round}=require('../sweep/stats.cjs');
const {snapshot}=require('../sweep/history.cjs');
const {readData,months,pair,normalize}=require('./pvp.cjs');
const save=(name,rows)=>csv(rows,path.join(__dirname,'pvp-'+name+'.csv'));
const stock=loadCSV(__dirname+'/league-usage.csv');
const results=loadCSV(__dirname+'/league-results.csv');
const field=loadCSV(__dirname+'/../sweep/pivot-field.csv');
const pct=(n,d)=>d?round(100*n/d):'';
function norm(counts){
  const sum=Object.values(counts).reduce((s,v)=>s+v,0);
  if(!sum)throw Error('Empty distribution');
  return Object.fromEntries(Object.entries(counts).map(([n,v])=>[n,v/sum]));
}
function distribution(keys){
  const counts={};
  for(const k of keys)counts[k]=(counts[k]||0)+1;
  return norm(counts);
}
function mean(rows){
  const out={};
  for(const row of rows)for(const [k,v] of Object.entries(row))out[k]=(out[k]||0)+v/rows.length;
  return out;
}
function overlap(a,b){
  return Object.entries(a).reduce((s,[k,v])=>s+Math.min(v,b[k]||0),0);
}
function profiles(leads){
  return {species:distribution(leads.flat()),pairs:distribution(leads.map(pair))};
}
function summarize(rows){
  return Object.fromEntries(['species','pairs'].map(k=>[k,mean(rows.map(r=>r[k]))]));
}
function reference(groups){
  // Compare equally sized samples from public games to the remaining logs.
  // Draw one side per game. Keep the other side out of the reference too.
  const rng=new PRNG([67,44,136,89]),scores={species:[],pairs:[]};
  for(let i=0;i<200;i++){
    const chosen=[],rest=[];
    for(const g of groups){
      const indices=new Set();
      while(indices.size<40)indices.add(rng.next(g.length));
      chosen.push(profiles([...indices].map(j=>g[j].leads[rng.next(2)])));
      rest.push(profiles(g.filter((_,j)=>!indices.has(j)).flatMap(r=>r.leads)));
    }
    const a=summarize(chosen),b=summarize(rest);
    for(const k of Object.keys(scores))scores[k].push(100*overlap(a[k],b[k]));
  }
  return Object.fromEntries(Object.entries(scores).map(([k,v])=>{
    v.sort((a,b)=>a-b);
    return [k,{p05:round(v[10]),median:round((v[99]+v[100])/2),p95:round(v[189])}];
  }));
}
function report(dir){
  const games=readData(dir);
  const groups=months.map(m=>games.filter(r=>r.month===m));
  const adoption=months.map(m=>Object.fromEntries(Object.entries(snapshot(dir,m))
    .map(([k,v])=>[k,v.usage.weighted])));
  const team=mean(adoption),ladder=mean(adoption.map(norm));
  const actual=summarize(groups.map(g=>profiles(g.flatMap(r=>r.leads))));
  const sim=profiles(field.map(r=>[r.a,r.b]));
  const preset=profiles(stock.map(r=>[r.lead,r.mate]));
  const field4=distribution(field.flatMap(r=>[r.a,r.b,r.c,r.d]));
  const registered=mean(groups.map(g=>distribution(g.flatMap(r=>r.species.flat()))));
  const base=reference(groups);
  const summary=['species','pairs'].map(k=>({type:k,field:pct(overlap(sim[k],actual[k]),1),
    presets:pct(overlap(preset[k],actual[k]),1),...base[k]}));
  console.table(summary);
  save('similarity',summary);
  const items={ladder,registered,field4,otsLead:actual.species,fieldLead:sim.species,presetLead:preset.species};
  const species=[...new Set(Object.values(items).flatMap(Object.keys))].sort((a,b)=>(ladder[b]||0)-(ladder[a]||0));
  save('species',species.map(name=>({name,ladderTeamPct:pct(team[name]||0,1),
    registeredTeamPct:pct(6*(registered[name]||0),1),...Object.fromEntries(Object.entries(items)
    .map(([k,v])=>[k,pct(v[name]||0,1)]))})));
  console.log('4 vs 6 slot overlap',pct(overlap(field4,ladder),1),'6 vs 6',pct(overlap(registered,ladder),1));
  const sides=games.flatMap(r=>r.leads.map((leads,i)=>({
    leads,key:pair(leads),preview:r.species[i],win:r.winner===i,rated:r.rated,
    ally:r.allyBeat[i],sheet:r.teams[i].packed
  })));
  const top=Object.keys(actual.pairs).sort((a,b)=>actual.pairs[b]-actual.pairs[a]).slice(0,20);
  const keys=new Set([...top,...stock.map(t=>pair([t.lead,t.mate]))]);
  const table=[...keys].map(key=>{
    const [a,b]=key.split('/'),r=stock.find(t=>pair([t.lead,t.mate])===key);
    const preset=results.find(t=>t.id===r?.id);
    const present=sides.filter(s=>s.preview.includes(a)&&s.preview.includes(b));
    const open=sides.filter(s=>s.key===key),rated=open.filter(s=>s.rated);
    const wins=open.filter(s=>s.win).length;
    return {a,b,id:r?.id||'',both:present.length,leads:open.length,leadGivenBoth:pct(open.length,present.length),
      wins,winPct:pct(wins,open.length),ratedN:rated.length,ratedWin:rated.filter(s=>s.win).length,
      share:pct(actual.pairs[key],1),fieldN:field.filter(f=>pair([f.a,f.b])===key).length,
      poolPct:preset?.poolRate??'',leaguePct:preset?.leagueRate??''};
  });
  save('pairs',table);
  const mice=sides.filter(s=>s.key===pair(['Maushold','Annihilape']));
  const sets=mice.map(s=>Teams.unpack(s.sheet).slice(0,2));
  const counts={leads:mice.length,beatUp:sets.filter(row=>row.some(p=>normalize(p.species)==='Maushold'&&
    p.moves.some(m=>toID(m)==='beatup'))).length,allyBeat:mice.filter(s=>s.ally).length,
    scarf:sets.filter(row=>row.some(p=>p.species==='Annihilape'&&toID(p.item)==='choicescarf')).length};
  console.log('Mice',counts);
  save('mice',[counts]);
}
module.exports={profiles,overlap,norm,mean,pct};
if(require.main===module)report(process.argv[2]);
