'use strict';
// Each manifest fixes the primary arm and additional comparisons before the
// new field is played. The manifest can be shared by both confirmation pools.
const {list:videos,configure:video,show}=require('./teams.cjs');
const {pilot}=require('./policy.cjs');
const {play}=require('./play.cjs');
const {classify}=require('./events.cjs');
const {live,can,has}=require('./actions.cjs');
const {readCSV}=require('./usage.cjs');
const {batch}=require('./run.cjs');
const {configs,schedule,boards,defendHard}=require('./challenge.cjs');
const {save,report}=require('./summary.cjs');
const tea=require('./tea.cjs'),inherit=require('./inherit.cjs'),sushi=require('./sushi.cjs');
const libs={C:tea,H:inherit,X:sushi,V:{list:videos,configure:video,pilot,score:classify}};
function plans(file) {
  const rows=readCSV(file);
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate plan in '+file);
  return rows.map(r=>{
    const lib=libs[r.id[0]],p=lib.list().find(t=>t.id===r.id);
    if(!p)throw Error('Missing source row '+r.id);
    const modes=r.modes.split('|');
    if(!modes.includes(r.selected)||!modes.includes('plain')||!modes.includes('standard')||
      new Set(modes).size!==modes.length)throw Error('Invalid choices '+r.id);
    const pairs=r.pairs.split('|').map(key=>key.split('/'));
    if(!pairs.every(([a,b])=>a!==b&&modes.includes(a)&&modes.includes(b)))throw Error('Bad pair '+r.id);
    return {...p,modes,pairs,selected:r.selected,reason:r.reason};
  });
}
function variant(p,m) {
  const lib=libs[p.id[0]];
  let label=m;
  if(p.id[0]==='X'){
    if(m==='rear')label='standard';
    if(['hold','evade'].includes(m))label='stack';
  }
  if(!lib.list().find(v=>v.id===p.id).modes.includes(label)&&
      !['C','H'].includes(p.id[0]))throw Error('Unimplemented mode '+p.id+' '+m);
  if(p.id[0]==='H'&&m==='cashScrappy'){
    return {...lib.configure(p,'scrappy'),mode:'cash',label:m};
  }
  return {...lib.configure(p,label),label:m};
}
function entry(p){return {variants:new Map(p.modes.map(m=>[m,variant(p,m)]))};}
function action(b,p) {
  const lib=libs[p.id[0]],a=lib.pilot(b,p);
  if(p.id[0]==='X'){
    const s=b.p1;
    // Keeping Inner Focus on Glalie sacrifices the Ice-type boost. Only
    // evade checks whether the opponent has a live Fake Out user.
    if(b.turn===1&&p.key==='glalie'&&(p.label==='hold'||p.label==='evade'&&
      b.p2.active.some(q=>live(q)&&has(q,'fakeout'))))a[0]=a[0].replace(' mega','');
    // An additional direct-Commander control is allowed to use its own
    // explosion later with a protected partner, even after losing Dondozo.
    if(p.label==='rear'&&b.turn>1){
      const i=s.active.findIndex((q,j)=>live(q)&&can(s,j,p.trigger));
      if(i>=0&&s.foe.pokemonLeft>1){
        const mate=s.active[1-i];
        if(live(mate)&&!mate.volatiles.stall&&(can(s,1-i,'protect')||can(s,1-i,'wideguard'))){
          a[i]='move '+p.trigger+(a[i].endsWith(' mega')?' mega':'');
          a[1-i]=can(s,1-i,'protect')?'move protect':'move wideguard';
        }
      }
    }
  }
  return a;
}
function simulate(p,opp,seed,opt={}){return play(p,opp,seed,{...opt,blue:action,red:defendHard});}
const score=(g,p)=>libs[p.id[0]].score(g,p);
function setup(phase) {
  if(phase==='replicate')return {pool:'fresh',config:{series:22,n:4}};
  if(phase==='stress')return {pool:'counter',config:{series:23,n:4}};
  return {pool:phase,config:configs[phase]};
}
function explore(rows,phase,dir,file) {
  const opts={comparisons:p=>p.pairs,tag:p=>({phase,reason:p.reason})};
  const {pool,config}=setup(phase);
  const data=report(dir,rows,boards(pool).map(p=>p.id),config,opts);
  save(data,file);
}
function run(rows,phase,dir,shard=0,shards=1,ids='all') {
  const {pool,config}=setup(phase);
  batch(rows,phase,dir,shard,shards,ids,{config,fixtures:schedule(pool,config),entry,play:simulate,score});
}
function main(args) {
  const [file,cmd,...rest]=args;
  const rows=plans(file);
  if(cmd==='check'){
    for(const p of rows)entry(p);
    console.log(rows.length,'plans',rows.reduce((a,p)=>a+p.modes.length,0),'policies');
  } else if(cmd==='paste'||cmd==='play'){
    const [id,m,name,k='1']=rest,p=rows.find(r=>r.id===id);
    const v=entry(p).variants.get(m||p.selected);
    if(!v)throw Error('Check mode and plan');
    if(cmd==='paste')console.log(show(v));
    else {
      const {pool,config}=setup(rest[4]||(name.startsWith('K')?'counter':'fresh'));
      const sample=schedule(pool,config).find(row=>row.id===name)?.samples[k-1];
      if(!sample)throw Error('Use a listed board such as K018 and a trial from 1 to '+config.n);
      const {opponent,seed}=sample;
      console.log(score(simulate(v,opponent,seed,{trace:true}),v));
    }
  } else if(cmd==='report')explore(rows,...rest);
  else run(rows,cmd,...rest);
}
module.exports={libs,plans,entry,variant,action,simulate,score,explore,run,main};
if(require.main===module)main(process.argv.slice(2));
