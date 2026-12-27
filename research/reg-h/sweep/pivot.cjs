'use strict';
// Hit a teammate and bring in Costar with the very same move.
const {Dex}=require('@pkmn/sim');
const {make,pack,paste}=require('./catalog.cjs');
const {lineup}=require('./loadouts.cjs');
const {loadCSV,csv}=require('./stats.cjs');
const {history,snapshots,snapshot}=require('./history.cjs');
const {pilot}=require('./tune.cjs');
const {counter,active}=require('./counter.cjs');
const {rank}=require('./attack.cjs');
const {observer,witness}=require('./witness.cjs');
const {play}=require('./play.cjs');
const {experiment,revised}=require('./trial.cjs');
const sources={
  Mandibuzz:['Overcoat','speed','foulplay,airslash,snarl'],
  Kilowattrel:['Competitive','fast','thunderbolt,hurricane,airslash'],
  Ribombee:['Shield Dust','fast','moonblast,bugbuzz,psychic'],
  'Oricorio-Sensu':['Dancer','fast','revelationdance,airslash,icywind'],
  'Oricorio-Pom-Pom':['Dancer','fast','revelationdance,airslash,icywind'],
  Pachirisu:['Volt Absorb','speed','superfang,nuzzle,thunderbolt'],
  Masquerain:['Intimidate','fast','bugbuzz,hurricane,icebeam'],
  'Persian-Alola':['Fur Coat','fast','darkpulse,snarl,icywind'],
  'Zoroark-Hisui':['Illusion','fast','hypervoice,shadowball,flamethrower'],
  Staraptor:['Intimidate','jolly','bravebird,closecombat,doubleedge'],
  Scyther:['Technician','jolly','dualwingbeat,bugbite,closecombat'],
  Yanmega:['Speed Boost','fast','airslash,bugbuzz,ancientpower'],
  Illumise:['Prankster','fast','bugbuzz,dazzlinggleam,shadowball'],
  Jumpluff:['Infiltrator','fast','leafstorm,pollenpuff,energyball'],
  Noivern:['Telepathy','fast','hurricane,dracometeor,heatwave'],
  Cyclizar:['Regenerator','fast','dracometeor,overheat,thunderbolt'],
  Vivillon:['Compound Eyes','fast','hurricane,bugbuzz,energyball'],
  Tentacruel:['Clear Body','fast','sludgebomb,muddywater,icebeam'],
  Milotic:['Competitive','fast','muddywater,icebeam,hydropump'],
  Inteleon:['Torrent','fast','snipeshot,icebeam,darkpulse'],
  Vaporeon:['Water Absorb','fast','muddywater,icebeam,hydropump'],
  Kingdra:['Swift Swim','fast','muddywater,dracometeor,icebeam'],
  Golduck:['Cloud Nine','fast','hydropump,icebeam,psychic'],
  'Basculegion-F':['Adaptability','fast','shadowball,muddywater,icebeam'],
  'Rotom-Mow':['Levitate','fast','leafstorm,thunderbolt,shadowball'],
  'Rotom-Frost':['Levitate','fast','blizzard,thunderbolt,shadowball'],
  Luxray:['Intimidate','jolly','wildcharge,crunch,icefang'],
  Magnezone:['Sturdy','fast','flashcannon,thunderbolt,electroweb'],
};
const targets={
  Dudunsparce:['Rattled','fast','storedpower,hypervoice,earthpower,flamethrower',
    'Throat Spray','Serene Grace','Normal','special','hypervoice,earthpower,icebeam,flamethrower'],
  Armarouge:['Weak Armor','special','storedpower,heatwave,armorcannon,aurasphere',
    'Life Orb','Flash Fire','Fire','special','psychic,heatwave,armorcannon,aurasphere'],
  Polteageist:['Weak Armor','special','storedpower,shadowball,gigadrain,terablast',
    'Focus Sash','Weak Armor','Ghost','fast','storedpower,shadowball,gigadrain,shellsmash'],
  Hawlucha:['Unburden','adamant','acrobatics,closecombat,rockslide,ironhead',
    'White Herb','Unburden','Flying','offense','acrobatics,closecombat,rockslide,ironhead'],
  Drifblim:['Unburden','special','storedpower,shadowball,thunderbolt,airslash',
    'Life Orb','Unburden','Ghost','fast','psychic,shadowball,thunderbolt,airslash'],
  Espathra:['Speed Boost','modest','storedpower,luminacrash,dazzlinggleam,shadowball',
    'Life Orb','Speed Boost','Psychic','fast','luminacrash,dazzlinggleam,shadowball,energyball'],
  Sceptile:['Unburden','modest','leafstorm,energyball,focusblast,dragonpulse',
    'Life Orb','Overgrow','Grass','fast','leafstorm,energyball,focusblast,dragonpulse'],
  Klawf:['Anger Shell','offense','rockslide,highhorsepower,knockoff,stompingtantrum',
    'Life Orb','Anger Shell','Rock','jolly','rockslide,highhorsepower,knockoff,stompingtantrum'],
  Ceruledge:['Weak Armor','offense','bitterblade,shadowsneak,closecombat,poltergeist',
    'Clear Amulet','Flash Fire','Fire','jolly','bitterblade,shadowsneak,closecombat,poltergeist'],
};
const pools={
  uturn:{
    Dudunsparce:'Mandibuzz Kilowattrel Ribombee Oricorio-Pom-Pom Oricorio-Sensu Pachirisu Masquerain Persian-Alola Cyclizar Noivern',
    Armarouge:'Mandibuzz Kilowattrel Ribombee Oricorio-Sensu Illumise Persian-Alola',
    Polteageist:'Staraptor Scyther Yanmega Illumise Mandibuzz Oricorio-Sensu Persian-Alola Noivern Ribombee',
    Espathra:'Mandibuzz Zoroark-Hisui Masquerain Pachirisu Jumpluff Ribombee',
    Hawlucha:'Scyther Persian-Alola Pachirisu Oricorio-Pom-Pom',
    Drifblim:'Vivillon Oricorio-Sensu Jumpluff Masquerain Scyther',
    Sceptile:'Masquerain Zoroark-Hisui Ribombee Persian-Alola',
    Ceruledge:'Oricorio-Sensu Kilowattrel Yanmega',
    Klawf:'Staraptor Masquerain Scyther Yanmega Persian-Alola Cyclizar',
  },
  flipturn:{
    Armarouge:'Kingdra Tentacruel Vaporeon',Polteageist:'Tentacruel Kingdra Milotic Vaporeon',
    Espathra:'Vaporeon Tentacruel Inteleon',Hawlucha:'Tentacruel Golduck',
    Sceptile:'Golduck Tentacruel',Klawf:'Kingdra Golduck Basculegion-F',
    Ceruledge:'Golduck Kingdra Basculegion-F',
  },
  voltswitch:{Klawf:'Rotom-Mow Rotom-Frost Luxray Magnezone',Sceptile:'Rotom-Mow',Espathra:'Rotom-Frost'},
};
const previous=['../oddities/candidates','extensions','chains','spread','relay','blast','unlisted','handoff','eject'];
const key=(l,r)=>[l,r].sort().join('/');
function known(){
  return new Set(previous.flatMap(file=>loadCSV(__dirname+'/'+file+'.csv').map(r=>key(r.left,r.right))));
}
function catalog(dir){
  const data=snapshots.map(([m])=>[m,snapshot(dir,m)]),used=known(),out=[];
  for(const [trigger,pool] of Object.entries(pools))for(const [right,names] of Object.entries(pool)){
    for(const left of names.split(' ')){
      const h=history(left,right,data);
      if(used.has(key(left,right))||!['below5','unlisted'].includes(h.band))continue;
      used.add(key(left,right));
      const type=trigger==='uturn'?(right==='Ceruledge'?'Dark':'Psychic'):trigger==='voltswitch'?'Water':right==='Klawf'?'Rock':'Ground';
      out.push({id:'K'+String(out.length+1).padStart(3,'0'),trigger,type,...h});
    }
  }
  return out;
}
const list=()=>loadCSV(__dirname+'/pivot.csv');
function build(row){
  const {left,right,trigger,type}=row;
  const [ability,style,moves]=sources[left], [skill,profile,attacks,...alt]=targets[right];
  const donor=make(left,'Covert Cloak',ability,Dex.species.get(left).types[0],style,trigger+','+moves);
  const target=make(right,'Weakness Policy',skill,type,profile,attacks);
  const back=lineup('copy');
  if(alt[0]==='White Herb')back[0].item='Focus Sash';
  const team=[donor,target,...back];
  const p={...row,team,packed:pack(structuredClone(team)),family:'costar',tera:1,opening:'once'};
  p.alt=revised(p,t=>{t[1]=make(right,...alt);});
  return p;
}
function guide(b,p,m,leads){
  const mode=m==='standard'?'standard':['plain','enemy'].includes(m)?'plain':'open';
  const a=pilot(b,p,mode,leads);
  if(m==='enemy'&&b.turn===1){
    const score=t=>rank(leads[0],t,Dex.moves.get(p.trigger),false,false);
    const foe=b.p2.active.filter(active).sort((l,r)=>score(r)-score(l))[0];
    a[0]='move '+p.trigger+' '+(foe.position+1);
  }
  return a;
}
function entry(row){
  const p=build(row),modes=row.modes||['plain','standard','pivot'];
  const variants={plain:p,standard:p.alt,pivot:p,enemy:p};
  if(modes.includes('scrappy'))variants.scrappy=revised(p,t=>{t[2].ability='Scrappy';});
  function simulate(opp,m,seed,trace=false){
    const plan=variants[m],obs=observer();
    const game=play(plan,opp,m,seed,{trace,blue:guide,red:counter,chosen:obs.chosen});
    // An unbroken Illusion gives the first U-turn the last reserve's
    // nickname. Restore only the user of this move in the event audit.
    if(plan.left==='Zoroark-Hisui'){
      game.log=game.log.map(l=>l.replace(/^\|move\|p1a: [^|]+\|U-turn\|/,'|move|p1a: Zoroark|U-turn|'));
    }
    return witness(game,plan,obs.aims);
  }
  return {p,modes,simulate};
}
const design={tune:{n:2,series:26},wide:{n:2,series:27},hard:{n:4,series:28}};
module.exports={known,key,catalog,list,build,entry,guide,design};
if(require.main===module){
  const [phase,root,shard,shards,ids,board,m,k]=process.argv.slice(2);
  if(phase==='catalog')csv(catalog(root));
  else if(phase==='check'){
    const errors=new Set();
    for(const r of list())try{build(r);}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(list().length,'pairs');
  }else if(phase==='paste')console.log(paste(build(list().find(r=>r.id===root)).team));
  else experiment(phase,root+'/'+phase,shard,shards,ids,board,m,k,list(),entry,design);
}
