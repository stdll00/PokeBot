// The responding side sees the opposing sets and public battle state. It never
// receives the selected plan, move commands, seed or evaluation arm.
const {Dex}=require('@pkmn/sim');
const {attack,rank,hasMove:can}=require('./attack.cjs');
const {flee,timer,reserve,swap}=require('./policy.cjs');
const active=p=>p?.hp && !p.volatiles.commanding;
const moves=p=>p.moveSlots.filter(m=>m.pp>0).map(m=>Dex.moves.get(m.id));
const has=(p,m)=>p.moveSlots.some(v=>v.pp>0 && v.id===m);
const pos=p=>p.position+1;
const spread=m=>['allAdjacent','allAdjacentFoes'].includes(m.target);
const max=(a,f)=>Math.max(0,...a.map(f));
const first=p=>!p.activeMoveActions;
const free=p=>!p.volatiles.twoturnmove && !p.volatiles.mustrecharge;
const shield=m=>/move (protect|wideguard|spikyshield)/.test(m);
const bigBuff=p=>['atk','def','spa','spe'].some(k=>p.boosts[k]>=2);
const vulnerable=p=>p.hasAbility(['weakarmor','rattled','angerpoint','justified','stamina','watercompaction','steamengine']) ||
  p.hasItem('weaknesspolicy') || has(p,'ragefist');
function danger(target,foes,tera) {
  const proxy=tera ? Object.create(target) : target;
  if (tera) proxy.terastallized=target.teraType;
  return foes.reduce((s,q)=>s+max(moves(q).filter(m=>m.category!=='Status' && m.id!=='fling'),
    m=>rank(q,proxy,m,spread(m),q.terastallized)),0);
}
function fakeable(foes,q,field) {
  return !q.hasType('Ghost') && !q.hasAbility(['innerfocus','shielddust']) && !q.hasItem('covertcloak') &&
    !(field.isTerrain('psychicterrain') && q.isGrounded()) &&
    !foes.some(t=>t.hasAbility(['armortail','dazzling','queenlymajesty']));
}
const safePowder=q=>!q.hasType('Grass') && !q.hasAbility(['overcoat','goodasgold','magicbounce']) &&
  !q.hasItem('safetygoggles') && !q.status && !q.volatiles.substitute;
const strongest=(a,score)=>[...a].sort((x,y)=>score(y)-score(x))[0];
const targetScore=p=>Number(has(p,'explosion'))*4+Number(has(p,'perishsong'))*2+
  Number(vulnerable(p))*1.5+Number(bigBuff(p))*2+Math.max(p.storedStats.atk,p.storedStats.spa)/300;
function counter(b,board) {
  const s=b.p2, field=b.field;
  const aware=board.phase==='hard' || board.aware;
  const foes=s.foe.active.filter(active), us=s.active.filter(active);
  const tr=!!field.getPseudoWeather('trickroom');
  const opening=b.turn===1;
  const blast=foes.some(p=>has(p,'explosion'));
  const boosted=foes.some(bigBuff);
  const prep=foes.some(vulnerable);
  const singer=foes.find(q=>has(q,'perishsong'));
  const a=[attack(s,0),attack(s,1)];
  const risk=s.active.map(p=>active(p)?danger(p,foes):0);
  const heavySpread=blast || foes.some(p=>moves(p).some(m=>spread(m) && m.basePower>=80));
  const maxFoe=max(foes,p=>p.speed), maxUs=max(us,p=>p.speed);
  let covered=false;
  for (const [i,p] of s.active.entries()) {
    if (!active(p) || !free(p)) continue;
    const mate=s.active[1-i];
    const use=id=>can(s,i,id);
    const fake=strongest(foes.filter(q=>fakeable(foes,q,field)),targetScore);
    const spore=strongest(foes.filter(safePowder),targetScore);
    const settler=p.moveSlots.some(q=>['tailwind','trickroom','auroraveil'].includes(q.id));
    const protect=use('protect')?'protect':use('spikyshield')?'spikyshield':null;
    const willing=protect && p.lastMove?.id!==protect && !p.volatiles.stall && !covered;
    if (first(p) && use('fakeout') && fake && active(mate)) {
      a[i]='move fakeout '+pos(fake);
    } else if (use('wideguard') && active(mate) && (blast || (heavySpread && (opening || aware && p.lastMove?.id!=='wideguard')))) {
      a[i]='move wideguard'; covered=true;
    } else if (use('haze') && !us.some(bigBuff) &&
        (boosted || (aware && opening && prep && p.speed<maxFoe))) {
      a[i]='move haze';
    } else if (singer && opening && use('taunt') && !(p.hasAbility('prankster') && singer.hasType('Dark'))) {
      a[i]='move taunt '+pos(singer);
    } else if (active(mate) && p.lastMove?.id!=='afteryou' && use('afteryou') && has(mate,'eruption') && !tr && p.speed>mate.speed) {
      a[i]='move afteryou -'+pos(mate);
    } else if (active(mate) && (use('followme') || use('ragepowder')) && !blast &&
        (prep && opening || risk[1-i]>=1.2 || has(mate,'trickroom') && opening)) {
      a[i]=use('followme')?'move followme':'move ragepowder';
    } else if (use('tailwind') && !tr && !s.sideConditions.tailwind && active(mate) && (maxFoe>=mate.speed || opening)) {
      a[i]='move tailwind';
    } else if (use('trickroom') && !tr && active(mate) && (mate.speed+p.speed<maxFoe*1.55) &&
        !s.sideConditions.tailwind && !has(mate,'tailwind') && !(i===1 && a[0]==='move trickroom')) {
      a[i]='move trickroom';
    } else if (use('auroraveil') && field.isWeather('snow') && !s.sideConditions.auroraveil && s.pokemonLeft>1) {
      a[i]='move auroraveil';
    } else if (use('reflect') && !s.sideConditions.reflect && foes.some(q=>q.storedStats.atk>q.storedStats.spa)) {
      a[i]='move reflect';
    } else if (use('lightscreen') && !s.sideConditions.lightscreen && foes.some(q=>q.storedStats.spa>=q.storedStats.atk)) {
      a[i]='move lightscreen';
    } else if (spore && use('spore')) {
      a[i]='move spore '+pos(spore);
    } else if (aware && willing && active(mate) && !settler &&
        ((blast && !p.hasType('Ghost')) || (risk[i]>=2 && risk[i]>risk[1-i]))) {
      a[i]='move '+protect; covered=true;
    } else if (use('helpinghand') && active(mate) && mate.storedStats.spa>145 && !has(mate,'trickroom')) {
      a[i]='move helpinghand -'+pos(mate);
    } else if (use('recover') && p.hp<p.maxhp*.45 && risk[i]<1.2 && us.length>1) {
      a[i]='move recover';
    } else if (active(mate) && p.hp>p.maxhp*.8 && risk[i]<.6 && !bigBuff(p) && (use('nastyplot') || use('quiverdance'))) {
      a[i]=use('nastyplot')?'move nastyplot':'move quiverdance';
    } else if (aware && use('willowisp') && foes.some(t=>t.storedStats.atk>=145 && !t.status && !t.hasType('Fire'))) {
      a[i]='move willowisp '+pos(foes.find(t=>t.storedStats.atk>=145 && !t.status && !t.hasType('Fire')));
    } else if (aware && use('clearsmog') && boosted && foes.some(t=>bigBuff(t) && !t.hasType('Steel'))) {
      a[i]='move clearsmog '+pos(foes.find(t=>bigBuff(t) && !t.hasType('Steel')));
    } else if (use('partingshot') && !first(p) && reserve(s).length && !foes.some(t=>t.hasAbility(['defiant','competitive']))) {
      a[i]='move partingshot '+pos(strongest(foes,targetScore));
    }
  }
  // One voluntary switch to an immune Ghost, using only the visible moveset.
  if (aware && opening && blast && !covered) {
    const bench=reserve(s).find(p=>p.hasType('Ghost'));
    const t=strongest(us.filter(p=>!p.trapped && !p.hasType('Ghost') && !a[p.position].startsWith('move fakeout')),p=>risk[p.position]);
    if (t && bench) a[t.position]=swap(bench);
  }
  flee(s,a,board.escape||3);
  let best=.24, slot=-1;
  for (const [i,p] of s.active.entries()) {
    if (!active(p) || !s.activeRequest.active[i]?.canTerastallize || !free(p) || shield(a[i]) || !a[i].startsWith('move ')) continue;
    const m=Dex.moves.get(a[i].split(' ')[1]);
    const benefit=risk[i]-danger(p,foes,true);
    const bonus=m.type===p.teraType && m.category!=='Status' ? (spread(m) ? .7 : .42) : 0;
    if (benefit+bonus>best) {best=benefit+bonus; slot=i;}
  }
  if (slot>=0) a[slot]+=' terastallize';
  return a;
}
module.exports={counter,danger,active,moves,fakeable};
