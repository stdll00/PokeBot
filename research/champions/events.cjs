'use strict';
// Numeric masks are safe integers. Bit 31 and up are deliberately decoded
// arithmetically rather than with JavaScript's signed bitwise operators.
const keys=['win','other','hit','multi','twice','weak','friendlyKO','policy','gift','bond','onlyAlly',
  'anger','psych','costar','both','copyMax','copyKO','octo','dual','repeated','storm','blast','double',
  'revive','firstSwap','flash','blocked','justified','four','late','simple','commander','amp','exit',
  'song','perish','boostedKO','active','chain','recipe','finish','mega','holdMax','iceDouble','shed',
  'direct','policyGift','assist','triple','boostCopy'];
const extraKeys=['armor','healed','smash'];
if(keys.length+extraKeys.length>53) throw Error('Too many flags');
const value=Object.fromEntries(keys.concat(extraKeys).map((k,i)=>[k,2**i]));
const has=(v,k)=>Math.floor(v/value[k])%2===1;
function observed(g,p) {
  const e=new Set();
  const add=k=>e.add(k);
  const is=k=>e.has(k);
  if(g.winner==='Blue')add('win');
  else if(g.winner!=='Red')add('other');
  const boosts=new Map(),copies=new Set(),psych=new Set(),turns=new Set(),ticks=new Map();
  const stage=who=>{if(!boosts.has(who))boosts.set(who,{});return boosts.get(who);};
  const raised=who=>Object.values(stage(who)).some(v=>v>0);
  let actor='',move='',target='',turn=0,seen=false;
  let hits=0,explosions=0,ice=0,just=0,allyKO=false,foeKO=false,flare=false;
  let protectedAlly=false,caught=false;
  const partner=x=>x.startsWith('p1');
  const foe=x=>x.startsWith('p2');
  const currentAbility=new Map();
  const megas=new Set();
  function conclude() {
    if(flare&&allyKO&&!foeKO)add('onlyAlly');
    if(flare&&allyKO)add('shed');
    allyKO=foeKO=flare=false;actor=target=move='';seen=false;
  }
  for(const line of g.log) {
    const [,kind,who='',detail='',arg='']=line.split('|');
    if(['move','switch','drag','turn','upkeep','cant'].includes(kind))conclude();
    if(kind==='turn'){turn=Number(who);protectedAlly=false;}
    if(kind==='switch'||kind==='drag') {
      boosts.delete(who);copies.delete(who);psych.delete(who);currentAbility.delete(who);
      if(who.endsWith(': Gengar'))caught=false;
    }
    if(kind==='move'){actor=who;move=detail;target=arg;}
    if(kind==='-clearallboost'){boosts.clear();copies.clear();psych.clear();}
    if(kind==='-clearboost'){boosts.delete(who);copies.delete(who);psych.delete(who);}
    if(kind==='-clearnegativeboost')for(const k in stage(who))stage(who)[k]=Math.max(0,stage(who)[k]);
    if(kind==='-mega'&&partner(who)) {
      add('mega');megas.add(who);
      if(who.endsWith(': Absol')&&just>0&&stage(who).atk>0)add('late');
    }
    if(kind==='-singleturn'&&partner(who)&&detail==='move: Follow Me') protectedAlly=who;
    if(kind==='move'&&foe(who)&&protectedAlly&&target===protectedAlly){
      const index=who.startsWith('p2a')?0:1;
      const loc=Number(g.actions[turn-1]?.red[index]?.split(' ')[2]);
      if(loc>0&&loc!==(target.startsWith('p1a')?1:2))add('assist');
    }
    if(kind==='-start'&&foe(who)) {
      if (detail==='perish3'&&move==='Perish Song'&&partner(actor))add('song');
      if (detail==='perish0'&&is('song'))add('perish');
    }
    if(kind==='-start'&&partner(who)&&detail==='move: Octolock'&&partner(actor)&&who!==actor) add('octo');
    if(kind==='-ability'&&partner(who)) {
      currentAbility.set(who,detail);
      if(detail==='Weak Armor'&&partner(actor)&&actor!==who)add('armor');
      if(detail==='Simple'&&partner(actor)&&who!==actor&&move==='Simple Beam')add('simple');
      if(detail==='Justified'&&partner(actor)&&who!==actor) {
        add('justified');if(++just>=4)add('four');
      }
    }
    if(kind==='-activate'&&partner(who)) {
      if(detail==='ability: Commander')add('commander');
      if(detail==='ability: Symbiosis')add('gift');
      if(detail==='ability: Battle Bond'){add('bond');flare=move==='Surf'&&actor===who;}
      if(detail==='Skill Swap'&&partner(target)&&who===actor) {
        if(target.endsWith(': Chandelure')) {add('firstSwap');caught=true;}
        if(caught&&target.endsWith(': Golisopod')&&megas.has(target)) {add('flash');caught=false;}
      }
    }
    if(['-start','-immune','-activate'].includes(kind)&&who.endsWith(': Golisopod')&&partner(who)&&
       line.includes('Flash Fire')&&foe(actor)&&is('flash'))add('blocked');
    if (kind==='-enditem' && partner(who) && detail==='Weakness Policy' && !arg && partner(actor)&&who!==actor)add('policy');
    if(kind==='-supereffective'&&partner(who)&&partner(actor)&&actor!==who)add('weak');
    if(kind==='-heal'&&partner(who)&&line.includes('Revival Blessing'))add('revive');
    if(kind==='-heal'&&partner(who)&&move==='Fling'&&partner(actor)&&actor!==who&&arg.includes('Berry'))add('healed');
    if(['-boost','-unboost','-setboost'].includes(kind)&&partner(who)) {
      const n=(kind==='-unboost'?-1:1)*Number(arg);
      const s=stage(who);
      s[detail]=Math.min(6,Math.max(-6,kind==='-setboost'?n:(s[detail]||0)+n));
      if(line.includes('ability: Anger Point')&&partner(actor)&&who!==actor&&s.atk===6)add('anger');
      if(who.endsWith(': Dondozo')&&is('commander')&&is('simple')&&detail==='atk'&&n===4)add('amp');
      if(who.endsWith(': Serperior')&&move==='Leaf Storm'&&actor===who&&detail==='spa'&&n>0)add('storm');
      if(who.endsWith(': Serperior')&&is('octo')&&n>0&&(detail==='def'||detail==='spd')) {
        if(!ticks.has(turn))ticks.set(turn,new Set());
        ticks.get(turn).add(detail);
      }
      if(move==='Shell Smash'&&actor===who&&detail==='spa'&&n>0)add('smash');
      if(s.atk===6)add('holdMax');
    }
    if(kind==='-copyboost'&&partner(who)&&partner(detail)) {
      boosts.set(who,{...stage(detail)});
      if(raised(detail)){
        copies.add(who);
        if(stage(detail).atk===6)add('copyMax');
        if(line.includes('Psych Up')){add('psych');psych.add(who);}
        if(line.includes('Costar')){
          add('costar');
          if(psych.has(detail))add('both');
          if(detail.endsWith(': Greninja')&&is('shed')||detail.endsWith(': Dondozo')&&is('exit'))add('boostCopy');
        }
      }
    }
    if(kind==='-damage'&&partner(who)&&detail==='0 fnt'&&who.endsWith(': Tatsugiri')&&
      arg==='[from] psn'&&is('commander'))add('exit');
    if(kind!=='-damage'||!partner(actor)||arg)continue;
    if(partner(who)&&who!==actor){
      ++hits;turns.add(turn);
      if(detail==='0 fnt'){add('friendlyKO');if(move==='Surf'&&who.endsWith(': Floette'))allyKO=true;}
    }
    if(foe(who)){
      if(move==='Explosion'&&!seen){
        ++explosions;
        if(actor.endsWith(': Glalie')&&megas.has(actor))ice++;
      }
      seen=true;
      if(actor.endsWith(': Absol')&&is('late')&&stage(actor).atk>0)add('direct');
      if(detail==='0 fnt') {
        foeKO=true;
        if(raised(actor)){
          add('boostedKO');
          if(copies.has(actor))add('copyKO');
        }
      }
    }
  }
  conclude();
  const count=[...ticks.values()].filter(v=>v.size===2).length;
  if(count)add('dual');
  if(count>=2)add('repeated');
  if(hits)add('hit');
  if(hits>=2)add('multi');
  if(turns.size>=2)add('twice');
  if(explosions)add('blast');
  if(explosions>=2)add('double');
  if(ice>=2&&is('revive'))add('iceDouble');
  if(is('policy')&&is('gift'))add('policyGift');
  if(is('anger')&&is('both'))add('triple');
  if(g.states.some(s=>s.some(t=>t?.species==='Golisopod-Mega'&&t.ability==='flashfire')))add('flash');
  const triggers={
    sushi:'commander',bond:'policy',anger:'anger',lock:'octo',revive:'blast',swap:'firstSwap',justice:'justified',
  };
  const milestones={
    sushi:is('amp')&&is('exit')&&is('boostCopy'),
    bond:is('policyGift')&&is('shed')&&is('boostCopy'),
    anger:is('triple'),lock:is('dual')&&is('storm'),revive:is('iceDouble'),swap:is('flash'),justice:is('direct'),
  };
  if(is(triggers[p.family]))add('active');
  if(milestones[p.family])add('recipe');
  if(is('recipe')||is('policyGift')||is('anger')&&(is('psych')||is('costar'))||
    is('amp')||is('late')||is('double')&&is('revive'))add('chain');
  if(is('copyKO')||is('iceDouble')||is('blocked')||is('repeated')&&is('storm')||
    is('direct')&&is('four'))add('finish');
  return e;
}
function encode(e) {
  const mask=[...e].reduce((acc,k)=>acc+value[k],0);
  if(!Number.isSafeInteger(mask))throw Error('Unknown event or unsafe integer');
  return mask;
}
function classify(g,p) {return encode(observed(g,p));}
module.exports={keys,extraKeys,value,has,observed,encode,classify};
