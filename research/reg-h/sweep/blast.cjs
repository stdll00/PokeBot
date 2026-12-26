// Repeated self-KO, Revival Blessing and a Leppa Berry. A returning attacker
// must really take the field for a second or third explosion to be credited.
const {Dex}=require('@pkmn/sim');
const {make,partners,paste,pack}=require('./catalog.cjs');
const {templates}=require('./field.cjs');
const {snapshots,snapshot,history}=require('./history.cjs');
const {loadCSV,csv}=require('./stats.cjs');
const {base,flee,swap,reserve,endgame}=require('./policy.cjs');
const {play}=require('./play.cjs');
const {events}=require('../oddities/events.cjs');
const {hasMove:can}=require('./attack.cjs');
const {active,counter,fakeable}=require('./counter.cjs');
const {observer,witness}=require('./witness.cjs');
const {experiment}=require('./trial.cjs');
const list=()=>loadCSV(__dirname+'/blast.csv');
const first=['Skuntank','Shiftry','Golem','Metagross','Golem-Alola','Weezing-Galar','Garganacl','Forretress',
  'Minior','Drifblim','Glimmora','Magnezone','Electrode-Hisui','Weezing','Cryogonal','Coalossal'];
function catalog(dir) {
  const months=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const out=[];
  for (const left of first) for (const style of ['scarf','band','cloak','room']) {
    if(style==='room' && Dex.species.get(left).baseStats.spe>95)continue;
    const right='Rabsca';
    const {peak,band,directions,both}=history(left,right,months);
    out.push({id:'B'+String(out.length+1).padStart(3,'0'),left,right,style,peak,band,directions,both});
  }
  return out;
}
function team(row) {
  const {left,style}=row;
  const room=style==='room',electric=left==='Golem-Alola';
  const {ability,attacks}=partners.get(left);
  const item=({band:'Choice Band',scarf:'Choice Scarf',cloak:'Covert Cloak',room:'Choice Band'})[style];
  const a=make(left,item,electric?'Galvanize':ability,electric?'Electric':'Normal',
    room?['Brave',252,252,0,0,4,0]:'offense','explosion,'+attacks,room?{spe:0}:{});
  const b=make('Rabsca','Leppa Berry','Telepathy','Psychic',room?'fast':'modest',
    room?'revivalblessing,protect,expandingforce,trickroom':'revivalblessing,protect,psychic,bugbuzz',room?{}:{spe:0});
  const fish=make('Basculegion','Mystic Water',room?'Adaptability':'Swift Swim','Ghost','offense',
    'lastrespects,wavecrash,aquajet,crunch');
  const frog=make('Politoed','Damp Rock','Drizzle','Grass','modest','weatherball,icebeam,perishsong,protect');
  const team=room?[a,b,structuredClone(templates.get('Indeedee-F')),fish]:[a,b,fish,frog];
  const standard=structuredClone(team);
  const normal=standard[0];
  normal.teraType=Dex.species.get(left).types[0];
  const special=['Cryogonal','Magnezone','Glimmora','Electrode-Hisui','Weezing-Galar','Weezing','Drifblim'].includes(left);
  const fresh=make(left,special?'Choice Specs':item,ability,normal.teraType,
    special?(room?['Quiet',252,0,4,252,0,0]:'special'):room?['Brave',252,252,0,0,4,0]:'offense',
    'explosion,'+attacks,room?{spe:0}:{});
  if(electric) {fresh.ability='Galvanize';fresh.teraType='Electric';}
  fresh.moves[0]='Tera Blast';
  standard[0]=fresh;
  standard[1].item='Sitrus Berry';
  standard[1].moves[0]='Earth Power';
  const berry=structuredClone(team);
  berry[1].item='Sitrus Berry';
  const modes=['plain','standard','once','guard','twice','sitrus','twoGuard','loop','select'];
  if(!room) modes.push('song','loopSong');
  return {...row,family:'boom-revive',team,packed:pack(structuredClone(team)),room,
    alt:{team:standard,packed:pack(structuredClone(standard))},berry:{team:berry,packed:pack(berry)},
    order:room?'3214':'1234',modes,trigger:'explosion',tera:0};
}
function wantBlast(b,source) {
  const foes=b.p2.active.filter(active);
  const type=source.hasAbility('galvanize')?'Electric':'Normal';
  if(foes.some(t=>t.hasAbility('damp') || t.moves.includes('wideguard') ||
    !t.activeMoveActions&&t.moves.includes('fakeout')&&fakeable(b.p1.active.filter(active),source,b.field)))return false;
  return foes.filter(t=>Dex.getImmunity(type,t) && Dex.getEffectiveness(type,t)>=0 &&
    !(type==='Electric' && t.hasAbility(['voltabsorb','motordrive','lightningrod']))).length===2;
}
function guide(b,p,m) {
  const s=b.p1,[starter,bug]=s.active;
  const matches=q=>q.species.baseSpecies===Dex.species.get(p.left).baseSpecies;
  const original=active(starter) && matches(starter);
  const helper=active(bug) && bug.species.id==='rabsca';
  const terrain=p.room && active(starter) && starter.species.id==='indeedeef';
  const tera=original && !!s.activeRequest.active[0]?.canTerastallize;
  const a=base(s,tera?0:-1);
  const safe=helper || !active(bug) || bug.hasType('Ghost')&&p.left!=='Golem-Alola';
  if(terrain && helper && b.turn===1) {
    a[0]='move followme';a[1]='move trickroom';
  } else if(terrain && helper && b.turn===2) {
    const bomber=reserve(s).find(matches);
    if(bomber && !starter.trapped) a[0]=swap(bomber);
  } else if(original && safe && can(s,0,'explosion') && !['plain','standard','song'].includes(m)) {
    const already=events(b.log).filter(l=>l.startsWith('|-heal|p1') && l.includes('Revival Blessing')).length;
    const setup=!p.room || b.turn>=2;
    const allowed=m!=='select' || wantBlast(b,starter);
    if(setup && allowed) {
      a[0]='move explosion';
      if(helper) {
        const chain=['loop','select','loopSong'].includes(m);
        const restore=chain&&already<2 || ['twice','sitrus','twoGuard'].includes(m)&&!already;
        const guard=m==='guard' || (m==='twoGuard' && already>0);
        if(restore && can(s,1,'revivalblessing')) a[1]='move revivalblessing';
        else if(guard && can(s,1,'protect')) a[1]='move protect';
      }
    }
  }
  if(tera && a[0].startsWith('move ')) a[0]+=' terastallize';
  if(!p.room) {
    const idx=s.active.findIndex(t=>active(t) && t.species.id==='basculegion');
    if(idx>=0 && !b.field.isWeather('raindance')) {
      const frog=reserve(s).find(t=>t.species.id==='politoed'),mate=s.active[1-idx];
      if(frog && active(mate) && !mate.trapped && !a[1-idx].includes('explosion')) a[1-idx]=swap(frog);
    }
    if(m==='song'||m==='loopSong') endgame(s,a);
  }
  flee(s,a,1);
  return a;
}
function simulate(p,board,mode,seed,trace=false) {
  const plan={...p,...(mode==='standard'?p.alt:mode==='sitrus'?p.berry:{})};
  const obs=observer();
  const g=play(plan,board,mode,seed,{blue:guide,red:counter,trace,chosen:obs.chosen});
  return witness(g,plan,obs.aims);
}
function entry(row) {
  const p=team(row);
  return {p,modes:p.modes,simulate:(...args)=>simulate(p,...args)};
}
const sets=()=>list().flatMap(r=>{const p=team(r);return p.team.concat(p.alt.team);});
module.exports={catalog,list,team,entry,simulate,sets,guide};
if(require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if(dir==='catalog') {
    const out=catalog(shard),errors=new Set();
    for(const row of out)try{team(row);}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    csv(out);
  } else if(dir==='paste') {
    const p=team(list().find(r=>r.id===shard));
    console.log(paste([...p.order].map(n=>(shards==='standard'?p.alt.team:p.team)[n-1])));
  } else experiment('tune',dir,shard,shards,ids,board,mode,rep,list(),entry,{tune:{series:11,n:2}});
}
