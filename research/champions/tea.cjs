'use strict';
// Fling (10 BP healing berry), Shadow Sneak, Brutal Swing and Beat Up.
// Every switch and attack uses only information available before the turn.
const {make,validate}=require('./rules.cjs');
const {live,allyName,has,can,orders,mega,flee,attack}=require('./actions.cjs');
const {replacement,support}=require('./policy.cjs');
const {set,show}=require('./teams.cjs');
const {play,schedule,settings}=require('./play.cjs');
const {batch}=require('./run.cjs');
const {observed,encode}=require('./events.cjs');
const {csv,readCSV}=require('./usage.cjs');
const {catalog}=require('./pairs.cjs');
const {report,save,boardNames}=require('./summary.cjs');

// Name, ability, profile, four moves (trigger first), attack for the
// alternative moveset, alternative item, [trigger item], [alt ability].
const donors=[
  ['Raichu-Alola','Surge Surfer','fast','fling,thunderbolt,psychic,fakeout','voltswitch','Life Orb'],
  ['Typhlosion','Blaze','fast','fling,eruption,heatwave,shadowball','extrasensory','Choice Scarf'],
  ['Gliscor','Hyper Cutter','jolly','fling,acrobatics,knockoff,rockslide','poisonjab',''],
  ['Charizard','Blaze','fast','fling,airslash,heatwave,overheat','focusblast','Life Orb'],
  ['Gardevoir','Telepathy','fast','fling,storedpower,dazzlinggleam,psychup','psychic','Life Orb'],
  ['Medicham','Pure Power','jolly','fling,closecombat,zenheadbutt,psychup','fakeout','Life Orb'],
  ['Chesnaught','Bulletproof','jolly','fling,woodhammer,drainpunch,rockslide','knockoff','Assault Vest'],
  ['Houndoom','Flash Fire','fast','beatup,heatwave,darkpulse,protect','sludgebomb','Life Orb','Life Orb'],
  ['Gyarados','Intimidate','jolly','brutalswing,waterfall,powerwhip,crunch','protect','Sitrus Berry','Sitrus Berry'],
  ['Tyrantrum','Rock Head','jolly','brutalswing,headsmash,dragonclaw,closecombat','rockslide','Choice Scarf','Choice Scarf'],
  ['Gardevoir','Telepathy','fast','shadowsneak,storedpower,dazzlinggleam,psychup','psychic','Life Orb','Gardevoirite'],
  ['Medicham','Telepathy','quick','fling,drainpunch,zenheadbutt,psychup','fakeout','Life Orb','Sitrus Berry','Pure Power'],
  ['Grafaiai','Unburden','jolly','fling,acrobatics,gunkshot,psychup','knockoff','Life Orb'],
  ['Sceptile','Unburden','jolly','fling,acrobatics,leafstorm,rockslide','energyball','Life Orb'],
  ['Hawlucha','Unburden','jolly','fling,acrobatics,closecombat,rockslide','poisonjab','Life Orb'],
  ['Raichu-Alola','Surge Surfer','fast','fling,voltswitch,expandingforce,fakeout','thunderbolt','Life Orb'],
  ['Gliscor','Hyper Cutter','jolly','fling,acrobatics,uturn,rockslide','knockoff',''],
  ['Froslass','Cursed Body','fast','fling,icywind,shadowball,psychup','icebeam','Life Orb'],
];
const reserves={guard:['maid','bird'],wing:['bird','teeth'],pressure:['bird','tiger']};
const shared=['plain','standard','smash','hit','stack','call','smart'];
function list() {
  const plans=[];
  for(const [donor,definition] of donors.entries()){
    const [left,,,moves,,,item]=definition,trigger=moves.split(',')[0];
    for(const [bench,keys] of Object.entries(reserves)){
      if(bench==='wing'&&item==='Gardevoirite')continue;
      const modes=shared.slice();
      if(bench==='guard')modes.push('follow','pivot');
      if(moves.includes('psychup'))modes.push('copy','relay');
      plans.push({id:'C'+String(plans.length+1).padStart(3,'0'),family:'tea',donor,trigger,left,right:'Polteageist',
        bench,keys,modes,selected:'hit'});
    }
  }
  return plans;
}
function configure(p,mode) {
  const [name,ability,profile,moves,alt,altItem,item='Sitrus Berry',altAbility]=donors[p.donor];
  const regular=['standard','follow'].includes(mode);
  const donor=regular?make(name,altItem,altAbility||ability,profile,moves.replace(p.trigger,alt)):
    make(name,item,ability,profile,moves);
  const pot=make(p.right,regular?'Focus Sash':'Weakness Policy','Weak Armor',
    p.left==='Chesnaught'?'Modest:12/0/0/32/0/22':'special','shellsmash,storedpower,shadowball,gigadrain');
  const team=[donor,pot,...p.keys.map(set)];
  if(p.bench==='pressure')team[3].item='Leftovers';
  if(mode==='scrappy')team.find(t=>t.species==='Flamigo').ability='Scrappy';
  if(mode==='noArmor')pot.ability='Cursed Body';
  if(mode==='noPolicy')pot.item='Life Orb';
  if(mode==='noHeal')donor.item='Cheri Berry';
  return {...p,mode,order:mode==='follow'?'3214':'1234',...validate(team)};
}
function entry(p){return {variants:new Map(p.modes.map(m=>[m,configure(p,m)]))};}

function pilot(b,p) {
  const s=b.p1,[x,y]=s.active,m=p.mode,foes=s.foe.active.filter(live);
  const a=orders(s,[],true);
  const pot=live(y)&&allyName(y)==='Polteageist';
  const orig=live(x)&&x===s.pokemon.find(q=>q.set.species===p.left);
  const first=b.turn===1;
  const full=first&&!['plain','standard','smash','follow'].includes(m);
  const dark=foes.some(q=>has(q,'suckerpunch'));
  const sneaky=foes.some(q=>has(q,'fakeout')&&!q.activeMoveActions);
  const delayed=m==='smart'&&b.turn===2&&orig&&pot&&x.lastMove?.id==='fakeout'&&y.boosts.spa>0;
  if(first&&['standard','smash','follow'].includes(m)) {
    a[1]='move shellsmash';
    if(m!=='follow')support(s,a,0);
  } else if(full||delayed){
    if(m==='smart'&&first&&sneaky&&can(s,0,'fakeout')){
      support(s,a,0);a[1]='move shellsmash';
    } else if(can(s,0,p.trigger)){
      a[0]='move '+p.trigger+(p.trigger==='brutalswing'?'':' -2');
      const charge=m==='stack'||m==='smart'&&first&&dark;
      const boosts={...y.boosts};
      if(pot&&y.hasItem('weaknesspolicy')){boosts.spa+=2;boosts.atk+=2;}
      if(pot&&y.hasAbility('weakarmor'))boosts.spe+=p.trigger==='beatup'?6:2;
      a[1]=charge?'move shellsmash':attack(s,1,{boosts,noAlly:true});
    }
  } else if(first&&m==='plain')support(s,a,0);
  if(!first&&pot&&orig&&y.boosts.spa>=2){
    if(m==='call'&&b.turn===2)a[0]=replacement(s,0,'Flamigo')||a[0];
    if(m==='pivot'&&b.turn===2)a[0]=replacement(s,0,'Indeedee')||a[0];
    if(['copy','relay'].includes(m)&&can(s,0,'psychup')&&x.boosts.spa<2)a[0]='move psychup -2';
    if(m==='relay'&&x.boosts.spa>=2)a[1]=replacement(s,1,'Flamigo')||a[1];
  }
  for(const [i,q] of s.active.entries())if(live(q)) {
    if(['Indeedee','Incineroar'].includes(allyName(q)))support(s,a,i);
    if(allyName(q)==='Mawile'&&can(s,i,'psychup')&&q.boosts.atk<2&&live(s.active[1-i])&&
      s.active[1-i].boosts.atk>=2)a[i]='move psychup -'+(2-i);
  }
  flee(s,a);
  return mega(s,a);
}
function score(g,p) {
  const e=observed(g,p);
  if(e.has('policy')||e.has('armor'))e.add('active');
  if(e.has('policy')&&e.has('armor')){
    e.add('chain');
    if(e.has('psych')||e.has('costar'))e.add('recipe');
    if(e.has('boostedKO')||e.has('copyKO'))e.add('finish');
  }
  return encode(e);
}
const simulate=(p,opponent,seed,opt)=>play(p,opponent,seed,{...opt,blue:pilot});
function comparisons(p,m) {
  const pairs=[[m,'plain'],[m,'standard'],[m,'smash'],['hit','plain'],['hit','standard'],['stack','hit'],
    ['call','hit'],['smart','hit'],['pivot','hit'],['follow','standard'],[m,'follow'],['copy','hit'],['relay','copy']];
  return pairs.filter(([a,b],i)=>a!==b&&p.modes.includes(a)&&p.modes.includes(b)&&pairs.findIndex(
    ([x,y])=>x===a&&y===b)===i);
}
function select(p,all) {
  const choices=all.filter(r=>!['plain','standard','smash','follow'].includes(r.mode));
  return choices.sort((a,b)=>b.win-a.win||b.romance-a.romance)[0].mode;
}
function tag(p){return {donor:p.donor,left:p.left,right:p.right,trigger:p.trigger,bench:p.bench};}
function preview(phase,dir,file,plans=list()) {
  save(report(dir,plans,boardNames(phase),settings[phase],{comparisons,choose:select,tag,intervals:false}),file);
}
module.exports={donors,reserves,list,configure,entry,pilot,score,simulate,comparisons,select,tag,preview};
if(require.main===module) {
  const [cmd,...args]=process.argv.slice(2);
  const plans=list();
  if(cmd==='check'){
    const errors=new Set();
    for(const p of plans)for(const m of p.modes)try{configure(p,m);}catch(e){errors.add(p.left+' '+e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(plans.length,'plans',plans.reduce((s,p)=>s+p.modes.length,0),'policies');
  } else if(cmd==='catalog'){
    csv(catalog(args[0],plans,p=>configure(p,'hit')),args[1]);
  } else if(cmd==='paste'||cmd==='play'){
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
  else batch(plans,cmd,...[args[0],args[1]||0,args[2]||1,args[3]||'all'],{entry,play:simulate,score});
}
