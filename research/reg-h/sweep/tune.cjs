const {Dex}=require('@pkmn/sim');
const {anticipate,projected}=require('./forecast.cjs');
const {hasMove:can,attack}=require('./attack.cjs');
const {active,fakeable,counter}=require('./counter.cjs');
const {play}=require('./play.cjs');
const {measure,flag}=require('./events.cjs');
const {specs,config}=require('./loadouts.cjs');
const {avoid}=require('./redirect.cjs');
const {choices}=require('./compare.cjs');
const {scenarios,batch,run}=require('./validate.cjs');
const orders=choices([__dirname+'/screen-modes.csv',__dirname+'/extended-modes.csv']);
const arm=p=>p.opening||orders.get(p.parent).mode;
const controls=['plain','standard'];
const modes=controls.concat('open','select');
function use(p,id) {return p.moveSlots.some(m=>m.id===id && m.pp>0);}
function safe(b,p,leads) {
  const [l,r]=leads;
  const foes=b.p2.active.filter(active);
  if (p.trigger==='explosion') {
    if (foes.some(t=>use(t,'wideguard') || t.hasAbility('damp'))) return false;
    const effective=foes.filter(t=>Dex.getImmunity('Normal',t) && Dex.getEffectiveness('Normal',t)>=0);
    if (!effective.length || (effective.length===1 && foes.some(t=>t.hasType('Ghost') || t.teraType==='Ghost'))) return false;
  }
  const direct=Dex.moves.get(p.trigger).target==='normal';
  if (direct && !l.hasAbility(['propellertail','stalwart'])) {
    const powder=!l.hasType('Grass') && !l.hasItem('safetygoggles') && !l.hasAbility('overcoat');
    if (foes.some(t=>use(t,'followme') || (powder && use(t,'ragepowder')))) return false;
  }
  if (foes.some(t=>t.hasAbility('neutralizinggas')) && !r.hasItem('weaknesspolicy')) return false;
  return true;
}
function tryLate(b,p,leads) {
  if (b.turn!==1 || !can(b.p1,0,'protect') || !can(b.p1,1,'protect')) return false;
  return b.p2.active.some(q=>active(q) && use(q,'fakeout')) &&
    leads.some(q=>fakeable(leads,q,b.field));
}
function tactical(s,a) {
  const foe=s.foe.active.filter(active);
  for (const [i,p] of s.active.entries()) {
    if (!active(p) || !active(s.active[1-i]) || !a[i].startsWith('move ') || a[i].includes(' -') ||
        /move (protect|revivalblessing|explosion|perishsong|shellsmash)/.test(a[i])) continue;
    const tera=a[i].endsWith(' terastallize')?' terastallize':'';
    if (p.activeMoveActions) continue;
    const flinch=foe.filter(q=>fakeable(foe,q,s.battle.field)).sort((x,y)=>y.speed-x.speed)[0];
    if (can(s,i,'fakeout') && flinch) a[i]='move fakeout '+(flinch.position+1)+tera;
    else if (can(s,i,'tailwind') && !s.sideConditions.tailwind && !s.battle.field.getPseudoWeather('trickroom')) {
      a[i]='move tailwind'+tera;
    } else if (can(s,i,'shellsmash') && p.hp===p.maxhp) a[i]='move shellsmash'+tera;
  }
  return a;
}
function pilot(b,p,mode,leads) {
  const s=b.p1;
  const selected=mode==='select', standard=mode==='standard';
  const together=leads.every((t,i)=>t.hp && s.active[i]===t);
  const late=b.turn===2 && together && leads.every(t=>t.lastMove?.id==='protect');
  const first=b.turn===1;
  let phase=controls.includes(mode)?'plain':mode==='single'?'once':mode==='repeat'?'core':arm(p);
  if (selected && first && tryLate(b,p,leads)) {
    return [0,1].map(i=>'move protect'+(i===p.tera?' terastallize':''));
  }
  if (selected && together && (first || b.turn===2) && !safe(b,p,leads)) phase='plain';
  if (selected && late && phase!=='plain') phase='core';
  let a=anticipate(b,p,phase,leads);
  // In a delayed opening the recipient must choose its move with tera already active.
  if (selected && late && phase==='core' && a[0].includes(' -2')) {
    a[1]=attack(s,1,null,false,projected(s,a,null));
  }
  if (standard || phase==='plain' || !together || !first && !late) a=tactical(s,a);
  return avoid(s,a);
}
function simulate(p,opponent,mode,seed,trace=false) {
  const alt=mode==='standard'?{...p,...p.alt}:p;
  const game=play(alt,opponent,mode,seed,{blue:pilot,red:counter,trace});
  return measure(game,alt);
}
const settings={
  tune:{series:5,n:2}, final:{series:6,n:8}, hard:{series:7,n:16},
};
function suite({phase,dir,shard,shards,ids,board,mode,rep,cases}) {
  const {series,n}=settings[phase];
  const schedule=scenarios(phase,n,series);
  if (board) {
    const p=config(cases.find(r=>r.id===ids));
    const {opponent,seed}=schedule.find(f=>f.board.id===board).sample[rep-1];
    if (![...modes,'single','repeat'].includes(mode)) throw Error('Invalid mode');
    console.log(simulate(p,opponent,mode,seed,true));
    return;
  }
  batch({dir,shard,shards,ids,cases},row=>{
    const p=config(row);
    const include=row.selected?[...controls,row.selected]:modes;
    if (row.extra) include.push(row.extra);
    return run({dir,id:p.id,fixtures:schedule,modes:include,series,resume:process.env.RESUME==='1',
      simulate:(opponent,mode,seed)=>simulate(p,opponent,mode,seed)});
  });
}
module.exports={pilot,safe,arm,modes,simulate,suite,settings};
if(require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  suite({phase:'tune',dir,shard,shards,ids,board,mode,rep,cases:specs()});
}
