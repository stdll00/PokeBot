'use strict';
// Can a Weakness Policy hand-off pay for the ally attack? Keep the donor,
// recipient, two reserves and all fixed opponents matched across policies.
const {dex,make,validate}=require('./rules.cjs');
const {set,show}=require('./teams.cjs');
const {live,allyName,can,attack,has,orders,mega,flee}=require('./actions.cjs');
const {support,replacement,endgame}=require('./policy.cjs');
const {observed,encode}=require('./events.cjs');
const {schedule,play,settings}=require('./play.cjs');
const {catalog,form}=require('./pairs.cjs');
const {csv}=require('./usage.cjs');
const {batch}=require('./run.cjs');
const {save,report,boardNames}=require('./summary.cjs');
const donors={
  flower:['Floette-Eternal','Symbiosis','petalblizzard','dazzlinggleam,moonblast,lightofruin'],
  garden:['Florges','Symbiosis','petalblizzard','dazzlinggleam,moonblast,psychic'],
  ape:['Oranguru','Symbiosis','earthquake','psychic,hypervoice,instruct'],
};
// Species, ability, profile, moves, alternative item, optional standard moves.
const recipients={
  frog:['Greninja','Battle Bond','special','surf,darkpulse,icebeam,watershuriken','Life Orb','hydropump,darkpulse,icebeam,watershuriken'],
  diva:['Primarina','Liquid Voice','fast','hypervoice,moonblast,icebeam,psychic','Life Orb'],
  rain:['Politoed','Drizzle','fast','muddywater,icebeam,hydropump,psychic','Choice Scarf'],
  turtle:['Blastoise','Torrent','fast','muddywater,icebeam,aurasphere,darkpulse','Life Orb'],
  fish:['Basculegion-F','Adaptability','special','muddywater,shadowball,icebeam,hydropump','Life Orb'],
  gun:['Inteleon','Torrent','special','muddywater,snipeshot,icebeam,darkpulse','Life Orb'],
  shell:['Samurott-Hisui','Sharpness','physical','ceaselessedge,aquacutter,sacredsword,xscissor','Focus Sash'],
  scale:['Milotic','Competitive','fast','muddywater,icebeam,hydropump,dragonpulse','Life Orb'],
  claw:['Clawitzer','Mega Launcher','fast','muddywater,darkpulse,aurasphere,waterpulse','Life Orb'],
  dinosaur:['Tyranitar','Sand Stream','jolly','rockslide,crunch,icepunch,lowkick','Assault Vest'],
  rhino:['Rhyperior','Solid Rock','physical','rockslide,highhorsepower,icepunch,megahorn','Assault Vest'],
  star:['Starmie','Analytic','special','dazzlinggleam,psychic,icebeam,scald','Life Orb'],
  wolf:['Lycanroc','Steadfast','physical','rockslide,closecombat,crunch,accelerock','Focus Sash'],
  golem:['Golurk','No Guard','jolly','rockslide,headlongrush,dynamicpunch,poltergeist','Assault Vest'],
  pony:['Mudsdale','Stamina','physical','rockslide,highhorsepower,heavyslam,bodypress','Assault Vest'],
  bar:['Gholdengo','Good as Gold','special','makeitrain,shadowball,dazzlinggleam,thunderbolt','Life Orb'],
  armor:['Armarouge','Weak Armor','special','heatwave,storedpower,armorcannon,aurasphere','Life Orb','heatwave,psychic,armorcannon,aurasphere'],
  blade:['Ceruledge','Weak Armor','physical','bitterblade,shadowclaw,closecombat,shadowsneak','Focus Sash'],
  fox:['Delphox','Blaze','special','heatwave,psychic,dazzlinggleam,shadowball','Life Orb'],
  lamp:['Chandelure','Flash Fire','special','heatwave,shadowball,energyball,psychic','Life Orb'],
  hound:['Houndoom','Flash Fire','fast','heatwave,darkpulse,sludgebomb,overheat','Life Orb'],
  eruption:['Typhlosion','Blaze','fast','heatwave,eruption,shadowball,extrasensory','Life Orb'],
  metal:['Metagross','Clear Body','physical','ironhead,psychicfangs,rockslide,bulletpunch','Assault Vest'],
  speed:['Salazzle','Corrosion','special','heatwave,sludgebomb,dragonpulse,overheat','Focus Sash'],
  lava:['Heatran','Flash Fire','fast','heatwave,earthpower,flashcannon,overheat','Leftovers'],
  toad:['Toxtricity','Punk Rock','fast','overdrive,sludgebomb,snarl,hypervoice','Life Orb'],
  shock:['Bellibolt','Electromorphosis','fast','thunderbolt,muddywater,hypervoice,discharge','Assault Vest'],
  venom:['Gengar','Cursed Body','special','dazzlinggleam,shadowball,sludgebomb,icywind','Life Orb'],
  burst:['Pawmot','Iron Fist','physical','closecombat,doubleshock,icepunch,thunderpunch','Focus Sash'],
  magma:['Emboar','Reckless','physical','flareblitz,closecombat,rockslide,suckerpunch','Assault Vest'],
  camel:['Camerupt','Solid Rock','special','heatwave,earthpower,flashcannon,eruption','Life Orb'],
  garbage:['Garbodor','Weak Armor','physical','gunkshot,drainpunch,seedbomb,explosion','Life Orb'],
};
const backs={
  tiger:()=>set('tiger'),maid:()=>set('maid'),bird:()=>set('bird'),teeth:()=>set('teeth'),
  drain:()=>make('Tatsugiri','Sitrus Berry','Storm Drain','fast','muddywater,dracometeor,icywind,helpinghand'),
  absorb:()=>make('Politoed','Leftovers','Water Absorb','bulky','perishsong,muddywater,icebeam,protect'),
  shade:()=>make('Gardevoir','Psychic Seed','Telepathy','fast','psychup,dazzlinggleam,storedpower,moonblast'),
  skin:()=>make('Toxicroak','Black Belt','Dry Skin','jolly','fakeout,drainpunch,gunkshot,icepunch'),
};
const reserve={
  guard:['bird','tiger'],hearth:['bird','teeth'],screen:['maid','bird'],immune:['drain','bird'],
  song:['absorb','bird'],psych:['shade','bird'],cover:['bird','skin'],
};
const choices={scarf:'Choice Scarf',specs:'Choice Specs',orb:'Life Orb',water:'Mystic Water'};
function list(){
  const plans=[];
  function add(source,who,bench,item='scarf',trigger=donors[source][2]){
    const id='H'+String(plans.length+1).padStart(3,'0');
    const [left]=donors[source],[right]=recipients[who];
    const modes=['plain','standard','hit','cash','noGift'];
    if(who==='frog'){
      modes.push('bond','cover','torrent','guard');
      if(bench==='song')modes.push('song');
      if(bench==='psych')modes.push('psych');
    }
    if(source==='ape')modes.push('instruct');
    if(who==='garbage')modes.push('blast');
    plans.push({id,left,right,source,who,bench,item,trigger,modes,family:who==='frog'?'bond':'gift',selected:'hit'});
  }
  for(const item of ['scarf','specs','orb','water'])for(const bench of ['guard','immune','song','psych','cover']){
    add('flower','frog',bench,item);
  }
  for(const bench of ['guard','immune','song','psych'])add('garden','frog',bench);
  for(const source of ['flower','garden']){
    for(const who of ['diva','rain','turtle','fish','gun','shell','scale','claw','dinosaur','rhino','star','wolf','golem','pony']){
      for(const bench of ['guard','hearth'])add(source,who,bench);
    }
    for(const who of ['hound','eruption'])for(const bench of ['guard','hearth'])add(source,who,bench,'scarf','chillingwater');
    for(const who of ['diva','star','rhino','wolf','golem'])add(source,who,'guard','scarf','trailblaze');
  }
  for(const who of ['bar','armor','blade','fox','lamp','hound','eruption','metal','speed','lava','toad','shock','venom','burst','magma','camel','garbage']){
    for(const bench of ['guard','screen'])add('ape',who,bench);
    if(['armor','blade','garbage','bar','toad','lamp'].includes(who))add('ape',who,'guard','scarf','bulldoze');
  }
  return plans;
}
function configure(p,mode) {
  const [left,,base,moves]=donors[p.source], [right,ab,profile,attacks,alt,altMoves]=recipients[p.who];
  const regular=mode==='standard',noGift=['noGift','unlocked'].includes(mode);
  const defensive=p.trigger==='chillingwater';
  const lead=make(left,regular?'Focus Sash':mode==='unlocked'?'Leftovers':choices[p.item],
    noGift?(p.source==='ape'?'Telepathy':'Flower Veil'):'Symbiosis',regular?'fast':defensive?'Jolly:32/0/2/0/0/32':'fast',
    (regular?p.source==='ape'?'shadowball':'energyball':p.trigger)+','+moves);
  const slow=p.who==='frog'&&p.item!=='scarf'&&!regular;
  const recipient=make(right,regular?alt:'Weakness Policy',mode==='torrent'?'Torrent':ab,
    slow?'Modest:22/0/0/32/0/12':p.who==='frog'&&regular?'fast':profile,regular?altMoves||attacks:attacks);
  const team=[lead,recipient,...reserve[p.bench].map(k=>backs[k]())];
  if(regular&&alt===lead.item)lead.item='Sitrus Berry';
  if(mode==='scrappy')team.find(t=>t.species==='Flamigo').ability='Scrappy';
  if(mode==='noArmor')recipient.ability='Flash Fire';
  const taken=new Set();
  for(const i of [2,3,1,0]){
    if(taken.has(team[i].item))team[i].item=['Leftovers','Lum Berry','Mental Herb'].find(k=>!taken.has(k));
    taken.add(team[i].item);
  }
  if(dex.getEffectiveness(dex.moves.get(p.trigger).type,dex.species.get(right))<=0)throw Error(p.id+' not a weakness '+right+' '+base);
  return {...p,mode,order:'1234',...validate(team)};
}
function entry(p){return {variants:new Map(p.modes.map(m=>[m,configure(p,m)]))};}
function pilot(b,p){
  const s=b.p1,[x,y]=s.active,m=p.mode;
  const a=orders(s,[],true),foes=s.foe.active.filter(live);
  const regular=m==='plain'||m==='standard';
  const recipient=t=>allyName(t)===dex.species.get(p.right).baseSpecies;
  if(b.turn===1&&!regular){
    const fixed=dex.moves.get(p.trigger).target==='normal';
    a[0]='move '+p.trigger+(fixed?' -2':'');
    const boosts={...y.boosts,spa:y.boosts.spa+2,atk:y.boosts.atk+2};
    if(y.hasAbility('weakarmor')){boosts.spe+=2;boosts.def--;}
    if(y.hasAbility('stamina'))boosts.def++;
    const item=['noGift','unlocked'].includes(m)?'nothing':x.item;
    a[1]=attack(s,1,{noAlly:true,boosts,item});
    if(p.who==='frog'&&['bond','guard','torrent','cover','song','psych'].includes(m)){
      const impeded=foes.some(q=>has(q,'wideguard')||q.hasAbility(['waterabsorb','stormdrain','dryskin']));
      if(m!=='cover'||!impeded)a[1]='move surf';
    }
    if(m==='blast')a[1]='move explosion';
  }
  if(b.turn===2&&live(x)&&live(y)&&recipient(y)&&y.boosts.spa+y.boosts.atk>0){
    if(m==='cash')a[0]=replacement(s,0,'Flamigo')||a[0];
    if(m==='instruct'&&can(s,0,'instruct')&&y.lastMove&&y.lastMove.category!=='Status')a[0]='move instruct -2';
  }
  for(const [i,q] of s.active.entries()) {
    if(!live(q))continue;
    const teammate=s.active[1-i];
    if(['Incineroar','Toxicroak','Indeedee'].includes(allyName(q)))support(s,a,i);
    if(!live(teammate))continue;
    if(allyName(q)==='Flamigo'&&['guard','cover','song','psych'].includes(m)&&
       a[1-i].startsWith('move surf')&&can(s,i,'wideguard'))a[i]='move wideguard';
    if(allyName(q)==='Mawile'&&teammate.boosts.atk>=2&&q.boosts.atk<2&&can(s,i,'psychup'))a[i]='move psychup -'+(2-i);
    if(m==='psych'&&allyName(q)==='Gardevoir'&&teammate.boosts.spa>=2&&q.boosts.spa<2&&can(s,i,'psychup'))a[i]='move psychup -'+(2-i);
    if(p.who==='frog'&&['Tatsugiri','Politoed','Toxicroak','Gardevoir'].includes(allyName(teammate))&&
      allyName(q)==='Greninja'&&q.boosts.spa>=2&&can(s,i,'surf')&&b.turn>1&&['cover','song','psych'].includes(m)) {
      a[i]=attack(s,i);
    }
  }
  if(m==='song')endgame(s,a);
  flee(s,a);
  return mega(s,a);
}
const simulate=(p,opp,seed,opt)=>play(p,opp,seed,{...opt,blue:pilot});
function score(g,p) {
  const e=observed(g,p);
  if(p.family==='gift'){
    if(e.has('policy'))e.add('active');
    if(e.has('policyGift')){
      e.add('chain');
      const name=dex.species.get(p.right).baseSpecies;
      if(g.log.some(l=>l.includes('|-copyboost|p1')&&l.includes('|p1b: '+name+'|'))&&(e.has('psych')||e.has('costar')))e.add('recipe');
      if(e.has('boostedKO'))e.add('finish');
    }
  }
  return encode(e);
}
function tag(p){
  const {left,right,trigger,item,bench,family}=p;
  return {family,left,right,trigger,item,bench};
}
function comparisons(p,m) {
  const opts=[[m,'plain'],[m,'standard'],['hit','plain'],['hit','standard'],['hit','noGift'],['cash','hit'],
    ['instruct','hit'],['bond','torrent'],['bond','hit'],['guard','bond'],['cover','guard'],['song','guard'],['psych','guard'],['blast','hit']];
  return opts.filter(([a,b],i)=>a!==b&&p.modes.includes(a)&&p.modes.includes(b)&&opts.findIndex(([x,y])=>x===a&&y===b)===i);
}
function select(p,all) {
  return all.filter(r=>!['plain','standard','noGift','torrent'].includes(r.mode))
    .sort((a,b)=>b.win-a.win||b.romance-a.romance)[0].mode;
}
function preview(phase,dir,file,plans=list()) {
  save(report(dir,plans,boardNames(phase),settings[phase],{comparisons,choose:select,tag,intervals:false}),file);
}
module.exports={list,entry,configure,pilot,simulate,score,tag,select,comparisons,preview};
if(require.main===module) {
  const [cmd,...args]=process.argv.slice(2);
  const plans=list();
  if(cmd==='check'){
    const errors=new Set();
    for(const p of plans)for(const m of p.modes)try{configure(p,m);}catch(e){errors.add(e.message.replace(/^H\d+ /,''));}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(plans.length,'plans',plans.reduce((s,p)=>s+p.modes.length,0),'policies');
  } else if(cmd==='catalog')csv(catalog(args[0],plans,p=>configure(p,'hit')),args[1]);
  else if(cmd==='paste'||cmd==='play') {
    const [id,m,board,k='1']=args,p=plans.find(r=>r.id===id);
    if(!p||!p.modes.includes(m))throw Error('Check id and mode');
    const v=configure(p,m);
    if(cmd==='paste')console.log(show(v));
    else {
      const phase=({S:'screen',T:'tune',V:'test'})[board[0]];
      const {opponent,seed}=schedule(phase).find(f=>f.id===board).samples[k-1];
      console.log(score(simulate(v,opponent,seed,{trace:true}),v));
    }
  } else if(cmd==='report')preview(...args);
  else batch(plans,cmd,args[0],args[1]||0,args[2]||1,args[3]||'all',{entry,play:simulate,score});
}
