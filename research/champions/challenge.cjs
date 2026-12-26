'use strict';
// A second independent field plus deliberately difficult matchups. Never
// inspect the player's chosen actions or the battle RNG to select a counter.
const {dex,make,validate,seeds}=require('./rules.cjs');
const {months,readCSV,csv}=require('./usage.cjs');
const {build,schedules,templateList,toSet}=require('./field.cjs');
const {defend,boosted,has,live,can,allyName,fakeable,swap,bench,loc,mega}=require('./actions.cjs');
const counters={
  haze:['Milotic','Leftovers','Competitive','bulky','haze,scald,icebeam,protect'],
  ice:['Froslass','Focus Sash','Cursed Body','fast','haze,icywind,shadowball,willowisp'],
  punish:['Gengar','Focus Sash','Cursed Body','fast','haze,sludgebomb,shadowball,taunt'],
  shell:['Primarina','Leftovers','Liquid Voice','bulky','haze,hypervoice,moonblast,protect'],
  cold:['Glaceon','Choice Scarf','Snow Cloak','fast','freezedry,blizzard,shadowball,icebeam'],
  fire:['Chandelure','Air Balloon','Flash Fire','special','clearsmog,heatwave,shadowball,energyball'],
  singer:['Gengar','Gengarite','Cursed Body','fast','perishsong,shadowball,sludgebomb,protect'],
  ignore:['Clefable','Rocky Helmet','Unaware','wall','followme,moonblast,protect,thunderbolt'],
  croc:['Skeledirge','Leftovers','Unaware','bulky','torchsong,shadowball,protect,earthpower'],
  trick:['Whimsicott','Focus Sash','Prankster','fast','tailwind,taunt,encore,moonblast'],
  shield:['Garganacl','Sitrus Berry','Purifying Salt','strong','wideguard,rockslide,saltcure,bodypress'],
  damp:['Politoed','Sitrus Berry','Damp','bulky','haze,muddywater,icebeam,protect'],
  absorb:['Bellibolt','Assault Vest','Damp','bulky','thunderbolt,muddywater,acidSpray,voltswitch'],
  fast:['Weavile','Focus Sash','Pressure','jolly','fakeout,knockoff,iceshard,tripleaxel'],
  body:['Dondozo','Leftovers','Unaware','physical','wavecrash,orderup,rockslide,heavyslam'],
  mouth:['Tatsugiri','Focus Sash','Commander','fast','muddywater,dragonpulse,icywind,protect'],
  jet:['Regieleki','Magnet','Transistor','fast','electroweb,thunderbolt,voltswitch,protect'],
  Regidrago:['Regidrago','Choice Scarf',"Dragon's Maw",'special','dragonenergy,dragonpulse,earthpower,dracometeor'],
};
const difficult=[
  ['haze','haze Rillaboom Sneasler Gengar-Mega'],
  ['haze','ice Staraptor-Mega Archaludon Incineroar'],
  ['haze','punish Kingambit Garchomp Primarina'],
  ['haze','shell Incineroar Gholdengo Lucario-Mega-Z'],
  ['smog','fire Whimsicott Rillaboom Garchomp-Mega-Z'],
  ['smog','fire Farigiraf Golisopod-Mega Torkoal'],
  ['ignore','ignore Kingambit Garchomp Charizard-Mega-Y'],
  ['ignore','croc Sneasler Whimsicott Basculegion'],
  ['command','body mouth Kingambit Incineroar'],
  ['command','body mouth Sneasler Dragapult'],
  ['damp','damp Basculegion Archaludon Mawile-Mega'],
  ['damp','absorb Indeedee-F Armarouge Salamence-Mega'],
  ['guard','Pelipper Archaludon Basculegion Sneasler'],
  ['guard','Pelipper Basculegion-F Rillaboom Raichu-Mega-Y'],
  ['guard','Indeedee-F Armarouge Torkoal Hatterene'],
  ['guard','shield Gholdengo Tyranitar-Mega Excadrill'],
  ['fake','fast Gholdengo Staraptor-Mega Milotic'],
  ['fake','Sneasler Rillaboom Dragapult Milotic'],
  ['fake','Incineroar Raichu-Mega-X Sinistcha Kingambit'],
  ['fake','Sneasler Gengar-Mega Farigiraf Rillaboom'],
  ['terrain','Indeedee-F Delphox-Mega Kingambit Sneasler'],
  ['terrain','Indeedee-F Hatterene Torkoal Golisopod-Mega'],
  ['taunt','trick Hydreigon Floette-Mega Incineroar'],
  ['taunt','trick Gholdengo Rillaboom Staraptor-Mega'],
  ['burn','Sableye Garchomp-Mega Rillaboom Gholdengo'],
  ['burn','Dragapult Primarina Kingambit Incineroar'],
  ['ghost','Basculegion Ceruledge Politoed Archaludon'],
  ['ghost','Gholdengo Annihilape Sneasler Whimsicott'],
  ['ghost','singer Dragapult Rillaboom Kingambit'],
  ['room','Farigiraf Camerupt-Mega Torkoal Sneasler'],
  ['room','Sinistcha Torkoal Hatterene Incineroar'],
  ['snow','Ninetales-Alola cold Rillaboom Golisopod-Mega'],
  ['speed','jet Sneasler Kingambit Milotic'],
  ['speed','jet Regidrago Garchomp-Mega-Z Incineroar'],
  ['sun','Charizard-Mega-Y Venusaur Rillaboom Kingambit'],
  ['sun','Talonflame Charizard-Mega-Y Sneasler Rillaboom'],
];
const rosterKey=t=>t.map(n=>dex.species.get(counters[n]?.[0]||n).baseSpecies).sort().join('/');
const names=r=>[r.a,r.b,r.c,r.d];
function fixtures(){
  return difficult.map(([tag,members],i)=>{
    const [a,b,c,d]=members.split(' ');
    return {phase:'counter',id:'K'+String(i+1).padStart(3,'0'),tag,a,b,c,d};
  });
}
function generate(dir) {
  const old=schedules(),hard=fixtures(),out=[];
  const seen=new Set(old.concat(hard).map(r=>rosterKey(names(r))));
  const pool=templateList();
  for(const {month,pokemon} of months(dir).slice(-2)){
    const templates=pool.filter(t=>pokemon[t.name]);
    const picked=build(pokemon,templates,{seed:[8901,9,504,+month.slice(-4)],exclude:[...seen],
      phases:[['fresh',month==='202610'?'O':'N',80]]});
    for(const row of picked){out.push({...row,tag:month});seen.add(rosterKey(names(row)));}
  }
  return out;
}
function boards(phase) {
  if(phase==='counter')return fixtures();
  if(phase==='fresh')return readCSV(__dirname+'/fresh.csv');
  throw Error('Invalid field '+phase);
}
const configs={fresh:{series:20,n:8},counter:{series:21,n:8}};
function schedule(phase,opt=configs[phase]){
  const basic=new Map(templateList().map(t=>[t.name,toSet(t)]));
  const team=key=>counters[key]?make(...counters[key]):basic.get(key);
  return boards(phase).map((row,i)=>{
    const players=names(row).map(team);
    if(!players.every(Boolean))throw Error(row.id+' unknown '+names(row).filter(n=>!team(n)));
    let v;
    try {v=validate(players);}catch(e){throw Error(row.id+' '+e.message);}
    return {id:row.id,samples:seeds(opt.series,i,opt.n).map((seed,k)=>({
      opponent:{...row,...v,aware:!!(k%2)},seed,
    }))};
  });
}
const priority=p=>has(p,'explosion')||has(p,'mistyexplosion')||has(p,'beatup')||has(p,'simplebeam')||
  has(p,'frostbreath')||has(p,'octolock')||has(p,'fling')||p.hasAbility('symbiosis');
function defendHard(b,opp) {
  const a=defend(b,opp);
  if(!opp.aware)return a;
  const s=b.p2,threats=s.foe.active.filter(live);
  const blasts=threats.filter(t=>has(t,'explosion')||has(t,'mistyexplosion'));
  const support=threats.find(t=>has(t,'simplebeam')||has(t,'octolock')||has(t,'perishsong')||
    has(t,'shellsmash')||has(t,'clangoroussoul')||has(t,'noretreat')||has(t,'revivalblessing'));
  const high=threats.filter(boosted).sort((u,v)=>v.boosts.atk+v.boosts.spa-u.boosts.atk-u.boosts.spa);
  const acted=new Set();
  // Re-apply Mega Evolution once, after all substitutions.
  const cmd=a.map(x=>x.replace(/ mega$/,''));
  for(const [i,p] of s.active.entries()){
    if(!live(p)||p.volatiles.twoturnmove||p.volatiles.mustrecharge||cmd[i].startsWith('switch'))continue;
    const mate=s.active[1-i],ok=m=>can(s,i,m);
    const flinch=threats.filter(q=>fakeable(threats,q)||allyName(q)==='Glalie'&&q.canMegaEvo)
      .sort((u,v)=>Number(priority(v))-Number(priority(u)));
    if(ok('wideguard')&&live(mate)&&blasts.length&&!acted.has('shield')){
      cmd[i]='move wideguard';acted.add('shield');
    } else if(ok('fakeout')&&!p.activeMoveActions&&flinch.length&&!acted.has('fake')){
      cmd[i]='move fakeout '+loc(flinch[0]);acted.add('fake');
    } else if(ok('haze')&&high.length)cmd[i]='move haze';
    else if(ok('clearsmog')&&high.some(q=>!q.hasType('Steel')))cmd[i]='move clearsmog '+loc(high.find(q=>!q.hasType('Steel')));
    else if(ok('encore')&&threats.some(t=>['protect','endure','shellsmash','simplebeam','octolock'].includes(t.lastMove?.id))){
      cmd[i]='move encore '+loc(threats.find(t=>['protect','endure','shellsmash','simplebeam','octolock'].includes(t.lastMove?.id)));
    } else if(ok('taunt')&&support&&!support.volatiles.taunt)cmd[i]='move taunt '+loc(support);
    else if(ok('perishsong')&&s.foe.pokemonLeft<=2&&s.pokemonLeft>2&&!threats.some(t=>t.volatiles.perishsong)){
      cmd[i]='move perishsong';
    } else if(blasts.length&&b.turn===1&&!acted.has('shield')&&!p.volatiles.stall){
      if(ok('protect')||ok('detect'))cmd[i]='move '+(ok('protect')?'protect':'detect');
      else if(!p.trapped&&!p.hasType('Ghost')&&blasts.every(q=>allyName(q)!=='Glalie'&&has(q,'explosion'))){
        const ghost=bench(s).find(u=>u.hasType('Ghost')&&!cmd.includes(swap(u)));
        if(ghost)cmd[i]=swap(ghost);
      }
    }
  }
  return mega(s,cmd);
}
module.exports={counters,fixtures,generate,boards,names,configs,schedule,defendHard,rosterKey};
if(require.main===module) {
  const [dir,file]=process.argv.slice(2);
  if(dir)csv(generate(dir),file);
  else {
    const all=new Set(schedules().map(r=>rosterKey(names(r))));
    for(const phase of ['fresh','counter']){
      console.log(phase,schedule(phase).length);
      for(const r of boards(phase)){
        const k=rosterKey(names(r));
        if(all.has(k))throw Error(r.id+' repeats '+k);
        all.add(k);
      }
    }
  }
}
