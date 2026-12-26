// Reproduce the structure of an Anger Point relay with Regulation H species.
// All arms keep the same lead order. Protective plays have their own controls.
const {Dex}=require('@pkmn/sim');
const {make,pack,paste}=require('./catalog.cjs');
const {loadCSV,csv}=require('./stats.cjs');
const {snapshots,snapshot,history}=require('./history.cjs');
const {templates}=require('./field.cjs');
const {play}=require('./play.cjs');
const {attack,hasMove:can}=require('./attack.cjs');
const {active,counter,fakeable}=require('./counter.cjs');
const {projected}=require('./forecast.cjs');
const {reserve,swap,base,flee}=require('./policy.cjs');
const {observer,witness}=require('./witness.cjs');
const {experiment}=require('./trial.cjs');
const {lineup}=require('./loadouts.cjs');
const source={
  Froslass:['Cursed Body','frostbreath','psychup,tripleaxel,poltergeist','Wide Lens'],
  Meowscarada:['Overgrow','flowertrick','psychup,knockoff,tripleaxel','Covert Cloak'],
  Cryogonal:['Levitate','frostbreath','freezedry,flashcannon,icywind','Wide Lens'],
  Beartic:['Slush Rush','frostbreath','iciclecrash,closecombat,rockslide','Choice Scarf'],
  Glalie:['Inner Focus','frostbreath','icespinner,icefang,crunch','Choice Scarf'],
  Smeargle:['Own Tempo','flowertrick','psychup,extremespeed,spore','Choice Scarf'],
};
const targets={
  Primeape:['Eviolite','jolly','ragefist,drainpunch,rockslide,protect','Defiant'],
  'Tauros-Paldea-Aqua':['Clear Amulet','jolly','wavecrash,closecombat,rockslide,protect','Intimidate'],
  'Tauros-Paldea-Blaze':['Clear Amulet','jolly','flareblitz,closecombat,rockslide,protect','Intimidate'],
  Tauros:['Clear Amulet','offense','doubleedge,highhorsepower,rockslide,protect','Intimidate'],
  Krookodile:['Clear Amulet','jolly','powertrip,highhorsepower,rockslide,protect','Intimidate'],
  Crabominable:['Punching Glove','adamant','icehammer,drainpunch,rockslide,protect','Iron Fist'],
  Camerupt:['Sitrus Berry','adamant','flareblitz,highhorsepower,rockslide,protect','Solid Rock'],
};
const carriers={
  Metagross:['Clear Body','psychup,bulletpunch,ironhead,psychicfangs'],
  Shiftry:['Wind Rider','psychup,knockoff,leafblade,rockslide'],
  Mimikyu:['Disguise','psychup,shadowsneak,playrough,shadowclaw'],
  Gallade:['Sharpness','psychup,psychocut,sacredsword,shadowsneak'],
  Lucario:['Inner Focus','psychup,extremespeed,meteormash,closecombat'],
};
const list=()=>loadCSV(__dirname+'/relay.csv');
function catalog(dir) {
  const months=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const out=[];
  function add(left,right,style,third='Flamigo') {
    const {band,peak,directions,both}=history(left,right,months);
    const withRight=history(right,third,months);
    const id='R'+String(out.length+1).padStart(3,'0');
    out.push({id,left,right,style,third,band,peak,directions,both,thirdBand:withRight.band,thirdPeak:withRight.peak});
  }
  for (const right of Object.keys(targets)) {
    for (const left of Object.keys(source)) add(left,right,'main');
    for (const left of ['Froslass','Meowscarada']) add(left,right,'button');
    add('Meowscarada',right,'strong');
  }
  for (const third of Object.keys(carriers)) for(const right of ['Primeape','Krookodile','Tauros-Paldea-Blaze']) {
    add('Froslass',right,'button',third);
    add('Meowscarada',right,'button',third);
  }
  return out;
}
function indeedee() {
  const support=structuredClone(templates.get('Indeedee-F'));
  support.moves=['Follow Me','Helping Hand','Psychic','Dazzling Gleam'];
  return support;
}
function alternates(row,team) {
  const alt=structuredClone(team),[a,b]=alt;
  const variant={
    Froslass:['Focus Sash','fast','shadowball,icebeam,icywind,thunderbolt'],
    Meowscarada:['Focus Sash','jolly','flowertrick,knockoff,tripleaxel,playrough'],
    Cryogonal:['Focus Sash','fast','freezedry,flashcannon,icywind,icebeam'],
    Glalie:['Choice Scarf','jolly','icespinner,icefang,crunch,ironhead'],
    Beartic:['Choice Scarf','jolly','iciclecrash,closecombat,rockslide,aquajet'],
    Smeargle:['Focus Sash','speed','fakeout,spore,followme,superfang'],
  }[row.left];
  alt[0]=make(row.left,variant[0],a.ability,a.teraType,variant[1],variant[2]);
  b.ability=targets[row.right][3];
  if (row.right==='Krookodile') b.moves[0]='Knock Off';
  if (row.right==='Primeape') b.moves[2]='Close Combat';
  b.teraType=Dex.species.get(b.species).types[0];
  if (row.third!=='Flamigo') {
    alt[2].moves[0]=({Metagross:'Stomping Tantrum',Mimikyu:'Wood Hammer',Shiftry:'Fake Out',
      Gallade:'Leaf Blade',Lucario:'Bullet Punch'})[row.third];
  }
  return alt;
}
function team(row) {
  const {left,right,style,third}=row;
  const [ability,trigger,moves,item]=source[left];
  const [held,profile,hits]=targets[right];
  const strong=style==='strong';
  const special=left==='Cryogonal';
  const flower=trigger==='flowertrick';

  const ivs=flower?strong?{}:{atk:0}:{spa:0};
  const slow=['Camerupt','Crabominable'].includes(right);
  const tool=style==='button'?'Eject Button':slow&&left==='Smeargle'?'Focus Sash':item;
  const a=make(left,tool,ability,flower?'Grass':'Ice',special?'fast':strong?'jolly':flower?'chill':'jolly',trigger+','+moves,ivs);
  const b=make(right,held,'Anger Point',flower?'Steel':'Water',profile,hits);
  // Initial leads should be faster even before a speed tie roll.
  if(right.startsWith('Tauros') && ['Beartic','Cryogonal','Froslass'].includes(left) && b.nature==='Jolly') {
    b.nature='Adamant';
  }
  const c=third==='Flamigo'?lineup('copy')[0]:make(third,'Life Orb',carriers[third][0],'Steel','jolly',carriers[third][1]);
  const team=[a,b,c,indeedee()];
  const alt=alternates(row,team);
  const psych=a.moves.includes('Psych Up')&&!a.item.startsWith('Choice');
  const modes=['plain','standard','hit','early','guard','aid','noAid'];
  if (third==='Flamigo') modes.push('scrappy','natural');
  if (psych) modes.push('psych','safePsych');
  if (third!=='Flamigo') modes.push('swapOnly','wait');
  const raw=structuredClone(team);
  if (third==='Flamigo') raw[2].ability='Scrappy';
  return {...row,trigger,team,tera:1,family:'anger',packed:pack(structuredClone(team)),
    alt:{team:alt,packed:pack(structuredClone(alt))},raw:{team:raw,packed:pack(raw)},modes};
}
function assist(b,a,enabled=true) {
  if(!enabled) return;
  const s=b.p1;
  for(const [i,p] of s.active.entries()) {
    const ally=s.active[1-i];
    if(!active(p) || !active(ally) || p.species.id!=='indeedeef' || a[i].startsWith('switch'))continue;
    const foe=s.foe.active.filter(active);
    const directed=foe.some(q=>q.moveSlots.some(m=>m.pp && ['normal','any','adjacentFoe'].includes(Dex.moves.get(m.id).target)
      && !['fakeout','suckerpunch','extremespeed'].includes(m.id)));
    if (directed && can(s,i,'followme') && !a[1-i].includes('protect')) a[i]='move followme';
    else if (can(s,i,'helpinghand') && a[1-i].startsWith('move ') && Dex.moves.get(a[1-i].split(' ')[1]).category!=='Status') {
      a[i]='move helpinghand -'+(2-i);
    }
  }
}
function guide(b,p,m,leads) {
  const s=b.p1, first=b.turn===1;
  const a=base(s,first?1:-1);
  const triggered=!['plain','standard'].includes(m);
  const r=leads[1], ally=r===s.active[1] && r.hp>0;
  const activeBoost=ally && r.boosts.atk>=4;
  const lead=s.active[0], original=lead===leads[0]&&active(lead);
  const together=original && ally;
  if (triggered && together && !activeBoost && (first || b.turn===2) && can(s,0,p.trigger)) {
    a[0]='move '+p.trigger+' -2';
    a[1]=attack(s,1,null,first,projected(s,a,first?r.teraType:null));
  } else if (triggered && activeBoost && b.turn>=2 && b.turn<=4) {
    const support=m==='aid'||m==='noAid';
    const enter=['early','scrappy','swapOnly'].includes(m)||support;
    const wanted=support?'Indeedee-F':p.third;
    const bench=reserve(s).find(q=>q.species.name===wanted);
    const psy=original ? ['psych','safePsych'].includes(m) :
      lead?.species.name===p.third && ['early','wait'].includes(m);
    if (original && enter && bench && !lead.trapped && b.turn===2) a[0]=swap(bench);
    if (psy && active(lead) && lead.boosts.atk<4 && can(s,0,'psychup')) a[0]='move psychup -2';
    if (['guard','safePsych'].includes(m) && original && b.turn===2 && can(s,1,'protect')) a[1]='move protect';
  }
  if (first && !triggered && lead.species.id==='smeargle') {
    const all=s.foe.active.filter(active);
    const q=all.find(t=>fakeable(all,t,b.field));
    if (q && can(s,0,'fakeout')) a[0]='move fakeout '+(q.position+1);
    else if(can(s,0,'followme')) a[0]='move followme';
  }
  if(first) a[1]+=' terastallize';
  assist(b,a,m!=='noAid');
  flee(s,a,1);
  return a;
}
function simulate(p,opponent,mode,seed,trace=false) {
  const variant=mode==='standard'?p.alt:['natural','scrappy'].includes(mode)?p.raw:{};
  const plan={...p,...variant}, obs=observer();
  const game=play(plan,opponent,mode,seed,{blue:guide,red:counter,trace,chosen:obs.chosen});
  return witness(game,plan,obs.aims);
}
function entry(row) {
  const p=team(row);
  return {p,modes:p.modes,simulate:(...args)=>simulate(p,...args)};
}
function sets(){return list().flatMap(r=>{const p=team(r);return p.team.concat(p.alt.team);});}
module.exports={catalog,list,team,entry,simulate,sets,guide,assist,indeedee};
if(require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if(dir==='catalog'){
    const out=catalog(shard),errors=new Set();
    for(const row of out)try {team(row);} catch(e){errors.add(e.message);}
    if(errors.size) throw Error([...errors].join('\n'));
    csv(out);
  } else if(dir==='paste') {
    const p=team(list().find(r=>r.id===shard));
    console.log(paste(shards==='standard'?p.alt.team:p.team));
  } else experiment('tune',dir,shard,shards,ids,board,mode,rep,list(),entry,{tune:{series:9,n:2}});
}
