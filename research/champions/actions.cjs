'use strict';
// This is a move ranker, not the source of damage or win calculations. All
// choices are submitted to the Champions battle engine before seeing a roll.
const {dex}=require('./rules.cjs');
const live=p=>p?.hp>0&&!p.volatiles.commanding;
const allyName=p=>p?.species.baseSpecies;
const available=(s,i,m)=>!!s.activeRequest.active[i]?.moves.some(v=>!v.disabled&&v.id===m);
const bench=s=>s.pokemon.filter(p=>!p.isActive&&p.hp);
const swap=p=>'switch '+(p.position+1);
const has=(p,m)=>p.moveSlots.some(s=>s.id===m&&s.pp);
const loc=p=>p.position+1;
const factor=n=>n>=0?1+n/2:2/(2-n);
const spread=m=>m.target==='allAdjacent'||m.target==='allAdjacentFoes';
const boosted=p=>['atk','spa','def','spe'].some(k=>p.boosts[k]>=2);
const risky=p=>has(p,'explosion')||p.hasItem('weaknesspolicy')||
  p.hasAbility(['angerpoint','justified','weakarmor','contrary','symbiosis','simple','commander','costar','rattled']);
function fakeable(foes,p) {
  const field=p.battle.field;
  return !p.hasType('Ghost')&&!p.hasAbility(['innerfocus','shielddust'])&&!p.hasItem('covertcloak')&&
    !(field.isTerrain('psychicterrain')&&p.isGrounded())&&!foes.some(t=>t.hasAbility(['armortail','dazzling','queenlymajesty']));
}
function estimate(user,target,m,mass,forecast={}) {
  const field=user.battle.field;
  const rain=field.isWeather('raindance'),sun=field.isWeather('sunnyday');
  const grass=field.isTerrain('grassyterrain'),psychic=field.isTerrain('psychicterrain');
  const ability=forecast.ability || user.ability;
  const item=forecast.item || user.item;
  const data=forecast.mega?dex.species.get(forecast.mega):user.species;
  const mechanical=data!==user.species;
  const stages=forecast.boosts||user.boosts;
  const p=m.category==='Physical';
  let {basePower:power,type,priority}=m;
  const sunRain=rain||sun;
  const acc=m.accuracy===true||ability==='noguard'||target.hasAbility('noguard')||
    (rain&&['thunder','hurricane'].includes(m.id))||field.isWeather('snow')&&m.id==='blizzard'?1:m.accuracy*.01;
  switch(m.id) {
    case 'weatherball':if(sunRain){type=rain?'Water':'Fire';power=100;}break;
    case 'expandingforce':if(psychic&&user.isGrounded())power*=1.5;break;
    case 'solarbeam':if(!sun)power*=.38;break;
    case 'electroshot':power*=rain?1.5:.55;break;
    case 'fakeout':if(user.activeMoveActions)return 0;break;
    case 'ragefist':power=Math.min(350,(user.timesAttacked+1)*50);break;
    case 'powertrip':case 'storedpower':power=20*(1+Object.values(stages).reduce((s,v)=>s+Math.max(0,v),0));break;
    case 'lastrespects':power=50*(1+user.side.totalFainted);break;
    case 'knockoff':if(target.item&&!target.getItem().megaStone) power*=1.5;break;
    case 'acrobatics':if(!item)power*=2;break;
    case 'beatup':power=13*user.side.pokemonLeft;break;
    case 'fling':if(!item)return 0;power=10;break;
    case 'grassyglide':if(grass&&user.isGrounded())priority++;break;
    case 'eruption':case 'waterspout':power*=user.hp/user.maxhp;break;
    case 'freezedry':if(target.hasType('Water'))power*=4;break;
    case 'firstimpression':if(user.activeMoveActions)return 0;break;
    case 'doubleshock':if(!user.hasType('Electric'))return 0;break;
    case 'nightshade':return target.hasType('Normal')?0:Math.min(50,target.hp)/target.maxhp;
    case 'finalgambit':return target.hasType('Ghost')?0:Math.min(user.hp,target.hp)/target.maxhp;
    case 'superfang':return target.hasType('Ghost')?0:.45*target.hp/target.maxhp;
    case 'tripleaxel':power=105;break;
    case 'dragondarts':power=mass?50:100;break;
    case 'suckerpunch':power*=.8;break;
    default:
      if(m.multihit)power*=Array.isArray(m.multihit)?ability==='skilllink'?5:item==='loadeddice'?4.5:3:m.multihit;
  }
  if(type==='Normal'&&['refrigerate','aerilate','pixilate','galvanize'].includes(ability)) {
    type=({refrigerate:'Ice',aerilate:'Flying',pixilate:'Fairy',galvanize:'Electric'})[ability];power*=1.2;
  }
  if(m.flags.sound&&ability==='liquidvoice')type='Water';
  if(priority>0&&user.side!==target.side&&((psychic&&target.isGrounded())||
      target.alliesAndSelf().some(q=>q.hasAbility(['armortail','dazzling','queenlymajesty']))))return 0;
  const ghost=ability==='scrappy'&&['Normal','Fighting'].includes(type);
  if(!dex.getImmunity(type,target)&&!ghost)return 0;
  if(ability!=='moldbreaker') {
    if(type==='Water'&&target.hasAbility(['waterabsorb','dryskin','stormdrain']) ||
      type==='Electric'&&target.hasAbility(['lightningrod','voltabsorb','motordrive']) ||
      type==='Fire'&&target.hasAbility(['flashfire','wellbakedbody']) ||
      type==='Ground'&&target.hasAbility(['levitate','eartheater']) ||
      type==='Grass'&&target.hasAbility('sapsipper') || m.flags.wind&&target.hasAbility('windrider')||
      m.flags.sound&&target.hasAbility('soundproof') || target.side===user.side&&target.hasAbility('telepathy')) return 0;
  }
  const at=m.overrideOffensiveStat || (p?'atk':'spa');
  const df=m.overrideDefensiveStat || (p?'def':'spd');
  const crit=m.willCrit&&!target.hasAbility(['battlearmor','shellarmor']);
  const scale=mechanical?data.baseStats[at]-user.species.baseStats[at]:0;
  let a=(user.storedStats[at]+scale)*factor(target.hasAbility('unaware')?0:crit?Math.max(0,stages[at]):stages[at]);
  let d=target.storedStats[df]*factor(ability==='unaware'?0:crit?Math.min(0,target.boosts[df]):target.boosts[df]);
  if(m.id==='foulplay')a=target.storedStats.atk*factor(target.boosts.atk);
  if(at==='atk'&&['hugepower','purepower'].includes(ability))a*=2;
  if(at==='atk'&&item==='choiceband'||at==='spa'&&item==='choicespecs')a*=1.5;
  if(df==='spd'&&target.hasItem('assaultvest'))d*=1.5;
  if(df==='spd'&&target.hasType('Rock')&&field.isWeather('sandstorm'))d*=1.5;
  if(df==='def'&&target.hasType('Ice')&&field.isWeather('snow'))d*=1.5;
  let damage=(.44*power*a/d+2)*.925*2**dex.getEffectiveness(type,target);
  if(data.types.includes(type))damage*=ability==='adaptability'?2:1.5;
  if(crit)damage*=1.5;
  if(mass)damage*=.75;
  if(item==='lifeorb')damage*=1.3;
  if(type==='Fire'&&user.volatiles.flashfire)damage*=1.5;
  if(type==='Fire'&&sunRain||type==='Water'&&sunRain)damage*=(type==='Fire')===sun?1.5:.5;
  if(type==='Psychic'&&psychic&&user.isGrounded()||type==='Grass'&&grass&&user.isGrounded())damage*=1.3;
  if(grass&&['earthquake','bulldoze'].includes(m.id))damage*=.5;
  if(ability==='sharpness'&&m.flags.slicing)damage*=1.5;
  if(ability==='toughclaws'&&m.flags.contact)damage*=1.3;
  if(p&&user.status==='brn'&&ability!=='guts')damage*=.5;
  if(target.hp===target.maxhp&&target.hasAbility(['multiscale','shadowshield']))damage*=.5;
  if(target.allies().some(q=>q.hasAbility('friendguard')))damage*=.75;
  const ko=damage>=target.hp&&!(target.hp===target.maxhp&&!m.multihit&&
    (target.hasAbility('sturdy')||target.hasItem('focussash')));
  return acc*(Math.min(target.hp,damage)/target.maxhp+(ko?priority>0?1.05:.68:0));
}
const costs=new Set(['selfdestruct','explosion','mistyexplosion','finalgambit']);
function form(s,i) {
  const name=s.activeRequest.active[i]?.canMegaEvo;
  if(!name)return {};
  const evo=s.active[i].canMegaEvo;
  if(!evo)return {};
  const d=dex.species.get(evo);
  return {mega:d.name,ability:dex.abilities.get(d.abilities[0]).id};
}
function attack(s,i,opt={}) {
  const p=s.active[i];
  if(!live(p))return 'pass';
  const req=s.activeRequest.active[i],mate=s.active[1-i];
  const foes=s.foe.active.filter(live);
  const usable=req.moves.filter(m=>!m.disabled);
  let max=-Infinity,best;
  for(const slot of usable) {
    const m=dex.moves.get(slot.id);
    const targeted=s.battle.actions.targetTypeChoices(slot.target||'normal');
    if(m.category==='Status'||costs.has(m.id)||opt.skip?.includes(m.id))continue;
    if(m.target==='allAdjacent'&&live(mate)&&opt.noAlly)continue;
    const all=spread(m)||m.id==='expandingforce'&&s.battle.field.isTerrain('psychicterrain')&&p.isGrounded();
    for(const t of foes) {
      const many=all&&(foes.length>1||m.target==='allAdjacent'&&live(mate));
      let value=(all?foes:[t]).reduce((sum,q)=>sum+estimate(p,q,m,many,opt),0);
      if(m.target==='allAdjacent'&&live(mate))value-=estimate(p,mate,m,true,opt);
      if(value>max) {
        best='move '+m.id+(targeted?' '+loc(t):'');
        max=value;
      }
      if(all)break;
    }
  }
  if(best)return best;
  if(available(s,i,'protect'))return 'move protect';
  if(!usable.length)return 'move 1';
  const opt1=usable.find(o=>!costs.has(o.id)&&!opt.skip?.includes(o.id))||usable[0];
  const target=opt1.target==='adjacentAlly'?i-2:loc(foes[0]);
  return 'move '+opt1.id+(s.battle.actions.targetTypeChoices(opt1.target||'normal')?' '+target:'');
}
function mega(s,a,except=[]) {
  for(const [i,p] of s.active.entries())if(live(p)&&!except.includes(i)&&s.activeRequest.active[i]?.canMegaEvo&&
    a[i].startsWith('move ')) {a[i]+=' mega';break;}
  return a;
}
function orders(s,except=[],noAlly=false) {
  return [0,1].map(i=>attack(s,i,{...except.includes(i)?{}:form(s,i),noAlly}));
}
function flee(s,a) {
  const subs=bench(s).filter(p=>!a.includes(swap(p)));
  for(const [i,p] of s.active.entries())if(live(p)&&!p.trapped&&p.volatiles.perishsong?.duration<=2&&
    !a[i].startsWith('switch')&&subs.length)a[i]=swap(subs.shift());
}
const threats=p=>p.storedStats.atk+p.storedStats.spa+Number(risky(p))*220+Number(boosted(p))*180;
function defend(b,board) {
  const s=b.p2;
  const a=orders(s);
  const foes=s.foe.active.filter(live).sort((p,q)=>threats(q)-threats(p));
  const boardSpeed=Math.max(...foes.map(t=>t.speed),0);
  const first=b.turn===1,aware=board.aware,room=b.field.getPseudoWeather('trickroom');
  const blast=foes.some(t=>has(t,'explosion'));
  const prep=foes.some(risky),high=foes.some(boosted);
  const broad=foes.some(p=>p.moveSlots.some(q=>q.pp&&spread(dex.moves.get(q.id))));
  let cover=false;
  for(const [i,p] of s.active.entries()){
    if(!live(p)||p.volatiles.twoturnmove||p.volatiles.mustrecharge)continue;
    const mate=s.active[1-i],two=live(mate);
    const can=m=>available(s,i,m), fake=foes.find(q=>fakeable(foes,q));
    const shield=can('protect')?'protect':can('detect')?'detect':undefined;
    const canBlock=two&&!cover&&shield&&!p.volatiles.stall;
    const danger=aware&&canBlock&&foes.some(t=>t.speed>p.speed&&t.moveSlots.some(slot=>{
      const m=dex.moves.get(slot.id);
      return m.category!=='Status'&&slot.pp&&m.basePower>0&&estimate(t,p,m,spread(m))>1.5;
    }));
    if(two&&!p.activeMoveActions&&can('fakeout')&&fake)a[i]='move fakeout '+loc(fake);
    else if(two&&can('wideguard')&&(blast||broad&&(first||aware&&p.lastMove?.id!=='wideguard'))) {
      a[i]='move wideguard';cover=true;
    } else if(can('haze')&&(high||aware&&first&&prep))a[i]='move haze';
    else if(two&&(can('followme')||can('ragepowder'))&&(first||high||aware&&prep)&&!blast) {
      a[i]=can('followme')?'move followme':'move ragepowder';
    } else if(two&&can('tailwind')&&!room&&!s.sideConditions.tailwind&&(first||mate.speed<boardSpeed))a[i]='move tailwind';
    else if(can('trickroom')&&two&&!room&&mate.speed+p.speed<1.56*boardSpeed&&!s.sideConditions.tailwind&&
      !(i===1&&a[0]==='move trickroom'))a[i]='move trickroom';
    else if(can('auroraveil')&&!s.sideConditions.auroraveil&&b.field.isWeather('snow'))a[i]='move auroraveil';
    else if(aware&&canBlock&&(danger||blast)) {a[i]='move '+shield;cover=true;}
    else if(can('reflect')&&!s.sideConditions.reflect&&foes.some(t=>t.storedStats.atk>t.storedStats.spa))a[i]='move reflect';
    else if(can('lightscreen')&&!s.sideConditions.lightscreen&&foes.some(t=>t.storedStats.spa>t.storedStats.atk))a[i]='move lightscreen';
    else if(aware&&can('willowisp')&&foes.some(t=>t.storedStats.atk>130&&!t.status&&!t.hasType('Fire'))) {
      a[i]='move willowisp '+loc(foes.find(t=>t.storedStats.atk>130&&!t.status&&!t.hasType('Fire')));
    } else if(two&&can('helpinghand')&&Math.max(mate.storedStats.spa,mate.storedStats.atk)>145) a[i]='move helpinghand -'+(2-i);
    else if(aware&&can('partingshot')&&p.activeMoveActions&&bench(s).length&&!foes.some(t=>t.hasAbility(['defiant','competitive']))) {
      a[i]='move partingshot '+loc(foes[0]);
    } else if(can('recover')&&p.hp<p.maxhp*.4&&two) a[i]='move recover';
  }
  flee(s,a);
  return mega(s,a);
}
module.exports={live,allyName,can:available,bench,swap,has,loc,boosted,fakeable,estimate,form,attack,mega,orders,flee,defend};
