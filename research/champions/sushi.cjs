'use strict';
// Two ways of preparing a poisoned Tatsugiri: an ally KO to make room for
// Dondozo immediately, or a slower switch sequence that doubles the boosts.
const {make,validate}=require('./rules.cjs');
const {live,allyName,can,orders,mega,flee,attack}=require('./actions.cjs');
const {replacement}=require('./policy.cjs');
const {set,show}=require('./teams.cjs');
const {play,schedule,settings}=require('./play.cjs');
const {observed,encode}=require('./events.cjs');
const {batch}=require('./run.cjs');
const {catalog,form}=require('./pairs.cjs');
const {csv}=require('./usage.cjs');
const {save,report,boardNames}=require('./summary.cjs');
const opening={
  glalie:['Glalie','Glalitite','Inner Focus','jolly','explosion,bodyslam,iceshard,crunch'],
  eleki:['Regieleki','Choice Band','Transistor','physical','explosion,extremespeed,wildcharge,acrobatics'],
  elekiFast:['Regieleki','Choice Band','Transistor','jolly','explosion,extremespeed,wildcharge,acrobatics'],
  iron:['Metagross','Choice Band','Clear Body','physical','explosion,meteormash,bulletpunch,rockslide'],
  mega:['Metagross','Metagrossite','Clear Body','jolly','explosion,meteormash,bulletpunch,rockslide'],
  ironFast:['Metagross','Choice Scarf','Clear Body','physical','explosion,meteormash,bulletpunch,rockslide'],
  regidrago:['Regidrago','Choice Band',"Dragon's Maw",'physical','explosion,dragonclaw,crunch,icefang'],
  rock:['Regirock','Choice Band','Sturdy','physical','explosion,rockslide,bodypress,icepunch'],
  shell:['Forretress','Choice Band','Sturdy','strong','explosion,ironhead,rockslide,bodypress'],
  smoke:['Garbodor','Choice Band','Aftermath','physical','explosion,gunkshot,drainpunch,seedbomb'],
  snow:['Vanilluxe','Choice Band','Weak Armor','physical','explosion,iciclecrash,iceshard,freezedry'],
  ghost:['Gourgeist','Choice Band','Insomnia','physical','explosion,poltergeist,seedbomb,shadowsneak'],
  voice:['Sylveon','Choice Specs','Pixilate','special','mistyexplosion,hypervoice,shadowball,moonblast'],
  foam:['Primarina','Choice Specs','Liquid Voice','special','mistyexplosion,hypervoice,icebeam,moonblast'],
  garden:['Florges','Choice Specs','Flower Veil','special','mistyexplosion,dazzlinggleam,moonblast,psychic'],
  mind:['Gardevoir','Choice Specs','Telepathy','fast','mistyexplosion,psychic,moonblast,dazzlinggleam'],
  steel:['Gardevoir','Choice Scarf','Telepathy','special','mistyexplosion,psychic,moonblast,dazzlinggleam'],
  pig:['Grumpig','Life Orb','Thick Fat','special','simplebeam,psychic,earthpower,dazzlinggleam'],
  audino:['Audino','Audinite','Regenerator','Modest:14/0/0/32/0/20','simplebeam,drainingkiss,dazzlinggleam,helpinghand'],
  latios:['Latios','Latiosite','Levitate','fast','simplebeam,dragonpulse,lusterpurge,aurasphere'],
  latiosHit:['Latios','Life Orb','Levitate','fast','simplebeam,dracometeor,lusterpurge,aurasphere'],
  latiosCoat:['Latios','Haban Berry','Levitate','fast','simplebeam,dragonpulse,lusterpurge,aurasphere'],
};
const levels={
  bulky:['Leftovers','strong','curse,liquidation,orderup,earthquake'],
  fast:['Leftovers','physical','curse,liquidation,orderup,rockslide'],
  heavy:['Assault Vest','jolly','wavecrash,orderup,heavyslam,rockslide'],
};
function list(){
  const out=[];
  for(const [key,definition] of Object.entries(opening))for(const [speed] of Object.entries(levels)) {
    const trigger=definition[4].split(',')[0],beam=trigger==='simplebeam';
    const id='X'+String(out.length+1).padStart(3,'0');
    const modes=['plain','standard','direct','stack','scrappy','noPoison'];
    if(beam)modes.push('prepare','simple',...speed==='heavy'?[]:['boost']);
    else modes.push('block','noEndure');
    out.push({id,key,speed,trigger,beam,family:'sushi',selected:'stack',modes});
  }
  return out;
}
function configure(p,mode){
  const a=make(...opening[p.key]);
  const [item,profile,moves]=levels[p.speed];
  const bulk=make('Dondozo',item,'Unaware',profile,moves);
  const noOrb=mode==='standard'||mode==='noPoison';
  const partner=make('Tatsugiri',noOrb?'Focus Sash':'Toxic Orb','Commander',p.beam?
    'Naive:2/0/0/32/0/32':'Hasty:2/0/0/32/0/32','endure,protect,muddywater,dragonpulse');
  const bird=set('bird');
  if(mode==='scrappy')bird.ability='Scrappy';
  const direct=['standard','direct'].includes(mode);
  const order=direct?'2314':p.beam?(mode==='simple'||mode==='boost'?'1234':'3124'):'1324';
  return {...p,mode,order,...validate([a,bulk,partner,bird])};
}
const entry=p=>({variants:new Map(p.modes.map(m=>[m,configure(p,m)]))});
function pilot(b,p) {
  const s=b.p1,[x,y]=s.active,m=p.mode;
  const a=orders(s,[],true);
  const first=b.turn===1;
  if(!['plain','standard','direct'].includes(m)){
    if(!p.beam&&first) {
      a[0]='move '+p.trigger;
      if(m!=='noEndure')a[1]=m==='block'?'move protect':'move endure';
    }
    if(p.beam){
      const helper=opening[p.key][0];
      if(['simple','boost'].includes(m)){
        if(first) {
          a[0]='move simplebeam -2';
          if(m==='boost')a[1]='move curse';
        } else if(live(x)&&allyName(x)===helper&&live(y)&&allyName(y)==='Dondozo'){
          a[0]=replacement(s,0,'Tatsugiri')||a[0];
        }
      } else if(first){
        a[0]='move endure';
        a[1]='move '+opening[p.key][4].split(',')[1]+' -1';
      } else if(live(y)&&allyName(y)===helper&&live(x)){
        if(b.turn===2) {
          if(allyName(x)==='Tatsugiri')a[0]=replacement(s,0,'Dondozo')||a[0];
          if(m!=='prepare'&&can(s,1,'simplebeam')&&(a[0].startsWith('switch')||allyName(x)==='Dondozo')){
            a[1]='move simplebeam -1';
          }
        } else if(allyName(x)==='Dondozo')a[1]=replacement(s,1,'Tatsugiri')||a[1];
      }
    }
  }
  for(const [i,q] of s.active.entries())if(live(q)&&allyName(q)==='Dondozo'&&q.volatiles.commanded)a[i]=attack(s,i);
  flee(s,a);
  return mega(s,a);
}
function score(g,p){
  const e=observed(g,p);
  if(!p.beam&&e.has('commander')&&e.has('hit')&&e.has('exit')) {
    e.add('chain');
    if(e.has('boostCopy'))e.add('recipe');
  }
  return encode(e);
}
const simulate=(p,opponent,seed,opt)=>play(p,opponent,seed,{...opt,blue:pilot});
function tag(p){return {key:p.key,source:form(make(...opening[p.key])),trigger:p.trigger,speed:p.speed};}
function comparisons(p,m) {
  return [[m,'plain'],[m,'standard'],[m,'direct'],[m,'scrappy'],[m,'noPoison'],[m,'prepare'],[m,'simple'],
    [m,'boost'],['simple','standard'],['boost','simple'],[m,'block'],[m,'noEndure']].filter(
      ([a,b])=>p.modes.includes(a)&&p.modes.includes(b));
}
function preview(phase,dir,file,plans=list()) {
  save(report(dir,plans,boardNames(phase),settings[phase],{comparisons,tag,intervals:false}),file);
}
module.exports={opening,levels,list,entry,configure,pilot,score,simulate,tag,comparisons,preview};
if(require.main===module) {
  const [cmd,...args]=process.argv.slice(2);
  const plans=list();
  if(cmd==='check'){
    const errors=new Set();
    for(const p of plans)for(const m of p.modes)try{configure(p,m);}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(plans.length,'plans',plans.reduce((s,p)=>s+p.modes.length,0),'policies');
  } else if(cmd==='catalog')csv(catalog(args[0],plans,p=>configure(p,'stack')),args[1]);
  else if(cmd==='paste'||cmd==='play'){
    const [id,m,board,k='1']=args,p=plans.find(r=>r.id===id);
    if(!p||!p.modes.includes(m))throw Error('Check id and mode');
    const v=configure(p,m);
    if(cmd==='paste')console.log(show(v));
    else {
      const phase=({S:'screen',T:'tune',V:'test'})[board[0]];
      const {opponent,seed}=schedule(phase).find(f=>f.id===board).samples[k-1];
      console.log([...observed(simulate(v,opponent,seed,{trace:true}),v)]);
    }
  } else if(cmd==='report')preview(...args);
  else batch(plans,cmd,args[0],args[1]||0,args[2]||1,args[3]||'all',{entry,play:simulate,score});
}
