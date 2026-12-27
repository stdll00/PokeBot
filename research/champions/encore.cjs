'use strict';
// Perish trap with an Explosion immune partner and optional second detonation.
const {make,validate}=require('./rules.cjs');
const {show,set}=require('./teams.cjs');
const {opening}=require('./sushi.cjs');
const {can,has,live,allyName,orders,attack,mega,bench,swap}=require('./actions.cjs');
const {support,endgame}=require('./policy.cjs');
const {observed,encode}=require('./events.cjs');
const {play,schedule,settings}=require('./play.cjs');
const {batch}=require('./run.cjs');
const {catalog}=require('./pairs.cjs');
const {csv}=require('./usage.cjs');
const {save,report,boardNames}=require('./summary.cjs');
const attackers={
  eleki:['special','thunderbolt,electroweb,voltswitch,extremespeed','Magnet'],
  iron:['physical','meteormash,bulletpunch,rockslide,icepunch','Choice Band'],
  ghost:['physical','poltergeist,powerwhip,rockslide,shadowsneak','Choice Band'],
  rock:['strong','rockslide,icepunch,bodypress,thunderpunch','Assault Vest'],
  smoke:['physical','gunkshot,drainpunch,stompingtantrum,seedbomb','Choice Band'],
  shell:['strong','bodypress,ironhead,rockslide,seedbomb','Assault Vest'],
  regidrago:['special','dragonenergy,dragonpulse,earthpower,dracometeor','Choice Specs'],
  snow:['special','freezedry,icebeam,icywind,flashcannon','Choice Specs','Snow Warning'],
};
const backs={
  bless:['pawmot','ghost'],revive:['pawmot','king'],pair:['iron','ghost'],dual:['ghost','ghost'],
  rapid:['eleki','king'],trick:['mime','ghost'],hide:['sableye','king'],
};
function list(){
  const rows=[];
  for(const key of Object.keys(attackers))for(const [label,[second,last]] of Object.entries(backs)){
    if(key===second)continue;
    const id='Y'+String(rows.length+1).padStart(3,'0');
    const family=['mime','sableye'].includes(second)?'trap':second==='pawmot'?'revivePair':'two';
    const modes=['plain','standard','song','once','mix','finish','protect'];
    if(family!=='trap')modes.push('twice','again','last','safe');
    if(family==='revivePair')modes.push('bring');
    rows.push({id,source:opening[key][0],key,label,second,last,family,modes,selected:family==='trap'?'mix':'again'});
  }
  return rows;
}
function explosive(key,regular,second=false){
  const [name,item,ability,profile,moves]=opening[key], [norm,attacks,alt,skill]=attackers[key];
  return make(name,second?'Choice Scarf':regular?alt:item,regular?skill||ability:ability,regular?norm:profile,regular?attacks:moves);
}
function configure(p,mode){
  const regular=mode==='standard';
  const a=explosive(p.key,regular);
  const b=make('Gengar','Gengarite','Cursed Body','fast',regular?
    'shadowball,sludgebomb,dazzlinggleam,icywind':'shadowball,sludgebomb,perishsong,protect');
  let c;
  if(p.second==='pawmot')c=make('Pawmot','Focus Sash','Iron Fist','jolly',regular?
    'fakeout,closecombat,doubleshock,icepunch':'revivalblessing,closecombat,doubleshock,protect');
  else if(p.second==='mime')c=make('Mr. Mime','Focus Sash','Soundproof','fast','fakeout,dazzlinggleam,icywind,protect');
  else if(p.second==='sableye')c=make('Sableye','Focus Sash','Prankster','careful','fakeout,foulplay,knockoff,protect');
  else c=explosive(p.second,regular,true);
  const d=p.last==='ghost'?set('ghost'):make('Kingambit','Sitrus Berry','Supreme Overlord','strong','kowtowcleave,ironhead,suckerpunch,protect');
  return {...p,mode,order:'1234',...validate([a,b,c,d])};
}
const entry=p=>({variants:new Map(p.modes.map(m=>[m,configure(p,m)]))});
const count=q=>q?.volatiles.perishsong?.duration;
function pilot(b,p){
  const s=b.p1,m=p.mode,a=orders(s,[],true);
  const ordinary=m==='plain'||m==='standard';
  const once=m==='once'||m==='mix'||m==='finish'||m==='protect';
  const wantBlast=!ordinary&&m!=='song';
  const early=['mix','protect','again','safe','bring','song'].includes(m);
  const delayed=m==='last'||m==='finish';
  const red=s.foe.active.filter(live);
  const singer=s.active.findIndex(t=>live(t)&&allyName(t)==='Gengar');
  const turn=b.turn;
  const safe=m==='safe';
  const stop=safe&&red.some(q=>q.hasAbility('damp')||has(q,'wideguard'));
  const already=b.log.some(l=>l.startsWith('|move|p1')&&l.includes('|Explosion|'));
  const revived=b.log.some(l=>l.startsWith('|-heal|p1')&&l.includes('Revival Blessing'));
  const fallen=s.pokemon.find(q=>q.fainted&&allyName(q)===p.source);
  const trapped=red.some(t=>count(t));
  if(turn===1&&singer>=0&&early&&(!safe||!red.some(q=>q.hasAbility(['soundproof','goodasgold'])))){
    a[singer]='move perishsong';
  }
  if(delayed)endgame(s,a);
  for(const [i,q] of s.active.entries()){
    if(!live(q))continue;
    const mate=s.active[1-i];
    if(['Mr. Mime','Sableye','Pawmot'].includes(allyName(q)))support(s,a,i);
    if(ordinary)continue;
    if(early&&turn>1&&trapped&&can(s,i,'protect')&&!q.volatiles.stall&&count(q)!==2&&
       (allyName(q)==='Gengar'||['Sableye','Mr. Mime'].includes(allyName(q))))a[i]='move protect';
    if(wantBlast&&!once&&p.second==='pawmot'&&allyName(q)==='Pawmot'){
      if(fallen&&!revived&&can(s,i,'revivalblessing'))a[i]='move revivalblessing';
      else if(revived&&m!=='bring'&&!q.trapped){
        const sub=bench(s).find(t=>allyName(t)===p.source);
        if(sub&&live(mate)&&mate.hasType('Ghost'))a[i]=swap(sub);
      }
    }
    if(!wantBlast||stop||!can(s,i,'explosion')||once&&already)continue;
    if(m==='protect'&&turn===1&&singer>=0)a[singer]='move protect';
    if(safe&&red.every(t=>t.hasType('Ghost')||t.hasAbility('damp')))continue;
    if(!live(mate)||mate.hasType('Ghost')||can(s,1-i,'protect')&&!mate.volatiles.stall) {
      a[i]='move explosion';
      if(live(mate)&&!mate.hasType('Ghost'))a[1-i]='move protect';
    }
  }
  if(m==='protect'&&turn===2&&singer>=0&&can(s,singer,'perishsong')&&!trapped)a[singer]='move perishsong';
  // Preserve Shadow Tag until the last turn. Avoid switching an unprotected
  // reserve directly into the second Explosion.
  for(const [i,q] of s.active.entries()){
    if(!live(q)||count(q)>1||!count(q)||q.trapped)continue;
    const sub=bench(s).filter(t=>!a.includes(swap(t))).sort((a,b)=>Number(b.hasType('Ghost'))-Number(a.hasType('Ghost')))[0];
    if(!sub)continue;
    a[i]=swap(sub);
    if(a[1-i]==='move explosion'&&!sub.hasType('Ghost'))a[1-i]=attack(s,1-i,{noAlly:true});
  }
  return mega(s,a);
}
const simulate=(p,opponent,seed,opt)=>play(p,opponent,seed,{...opt,blue:pilot});
function score(g,p){
  const e=observed(g,p);
  if(e.has('blast')||e.has('song'))e.add('active');
  if(e.has('blast')&&e.has('song')||e.has('double'))e.add('chain');
  if(e.has('blast')&&e.has('song')&&(e.has('double')||e.has('perish')))e.add('recipe');
  let last=false,detonated=false;
  for(const l of g.log){
    if(l.startsWith('|move|')) {
      if(l.startsWith('|move|p1')&&l.includes('|Explosion|'))detonated=true;
      last=detonated&&l.startsWith('|move|p1')&&l.includes('|Last Respects|');
    }
    if(last&&l.startsWith('|-damage|p2')&&l.endsWith('|0 fnt'))e.add('finish');
  }
  if(e.has('perish'))e.add('finish');
  return encode(e);
}
function comparisons(p,m){
  const choices=[[m,'plain'],[m,'standard'],['once','plain'],['song','plain'],['mix','once'],['mix','song'],
    ['protect','mix'],['finish','once'],['twice','once'],['again','twice'],['again','mix'],['safe','again'],
    ['again','bring'],['last','twice']];
  return choices.filter(([a,b],i)=>a!==b&&p.modes.includes(a)&&p.modes.includes(b)&&choices.findIndex(
    ([x,y])=>x===a&&y===b)===i);
}
function select(p,all) {
  return all.filter(r=>!['plain','standard','song'].includes(r.mode)).sort((a,b)=>b.win-a.win||b.romance-a.romance)[0].mode;
}
function tag(p){return {source:p.source,label:p.label,family:p.family,second:p.second,last:p.last};}
function preview(phase,dir,file,plans=list()){
  save(report(dir,plans,boardNames(phase),settings[phase],{comparisons,choose:select,tag,intervals:false}),file);
}
module.exports={attackers,backs,list,configure,entry,pilot,score,simulate,comparisons,tag,preview};
if(require.main===module){
  const [cmd,...args]=process.argv.slice(2),rows=list();
  if(cmd==='check'){
    const errors=new Set();
    for(const p of rows)for(const m of p.modes)try{configure(p,m);}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(rows.length,'plans',rows.reduce((s,p)=>s+p.modes.length,0),'policies');
  } else if(cmd==='catalog')csv(catalog(args[0],rows,p=>configure(p,p.selected)),args[1]);
  else if(cmd==='paste'||cmd==='play'){
    const [id,m,board,k='1']=args,p=rows.find(r=>r.id===id);
    if(!p||!p.modes.includes(m))throw Error('Check id and mode');
    const v=configure(p,m);
    if(cmd==='paste')console.log(show(v));
    else {
      const phase=({S:'screen',T:'tune',V:'test'})[board[0]];
      const {opponent,seed}=schedule(phase).find(f=>f.id===board).samples[k-1];
      console.log(score(simulate(v,opponent,seed,{trace:true}),v));
    }
  } else if(cmd==='report')preview(...args);
  else batch(rows,cmd,args[0],args[1]||0,args[2]||1,args[3]||'all',{entry,play:simulate,score});
}
