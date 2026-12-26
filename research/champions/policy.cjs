'use strict';
const {dex}=require('./rules.cjs');
const {live,allyName,can,bench,swap,loc,fakeable,attack,orders,mega,flee,has}=require('./actions.cjs');
const ordinary=m=>m==='plain'||m==='standard';
function replacement(s,i,name) {
  const p=bench(s).find(q=>allyName(q)===name);
  if(p&&live(s.active[i])&&!s.active[i].trapped)return swap(p);
}
function endgame(s,a) {
  if(s.foe.pokemonLeft>2)return;
  const counting=s.foe.active.some(t=>live(t)&&t.volatiles.perishsong);
  if(!counting && s.pokemonLeft>2 && !s.foe.active.some(t=>live(t)&&t.hasAbility(['soundproof','goodasgold']))) {
    const singer=s.active.findIndex((p,i)=>live(p)&&can(s,i,'perishsong'));
    if(singer>=0)a[singer]='move perishsong';
  } else if(counting) for(const [i,p] of s.active.entries()) {
    if(live(p)&&can(s,i,'protect')&&!p.volatiles.stall)a[i]='move protect';
  }
}
function support(s,a,i,style='redirect') {
  const mate=s.active[1-i];
  if(!live(s.active[i]) || !live(mate) || !a[i].startsWith('move '))return;
  const foes=s.foe.active.filter(live), target=foes.find(q=>fakeable(foes,q));
  if(!s.active[i].activeMoveActions&&can(s,i,'fakeout')&&target)a[i]='move fakeout '+loc(target);
  else if(style==='redirect'&&can(s,i,'followme')&&foes.some(q=>q.moveSlots.some(x=>
    x.pp&&dex.moves.get(x.id).target==='normal')))a[i]='move followme';
  else if(can(s,i,'helpinghand') && a[1-i].startsWith('move ') && dex.moves.get(a[1-i].split(' ')[1]).category!=='Status') {
    a[i]='move helpinghand -'+(2-i);
  }
}
function sushi(b,p,a) {
  const s=b.p1,[x,y]=s.active, m=p.mode;
  if(ordinary(m))return support(s,a,0);
  if(p.order==='1234' && live(x)&&live(y)&&allyName(x)==='Audino'&&allyName(y)==='Dondozo') {
    if(b.turn===1) {
      if(m!=='join')a[0]='move simplebeam -2';
      else support(s,a,0);
      if(m==='boost')a[1]='move curse';
    } else a[0]=replacement(s,0,'Tatsugiri')||a[0];
  } else if(p.order==='3124') {
    if(b.turn===1) {a[0]='move endure';a[1]='move drainingkiss -1';}
    else if(b.turn===2 && live(y)&&allyName(y)==='Audino') {
      if(allyName(x)==='Tatsugiri') a[0]=replacement(s,0,'Dondozo')||a[0];
      if(m!=='prepare'&&can(s,1,'simplebeam')&&(a[0].startsWith('switch')||allyName(x)==='Dondozo'))a[1]='move simplebeam -1';
    } else if (b.turn>=3&&live(y)&&allyName(y)==='Audino'&&allyName(x)==='Dondozo') {
      a[1]=replacement(s,1,'Tatsugiri')||a[1];
    }
  }
  for (const [i,q] of s.active.entries())if(live(q)&&allyName(q)==='Dondozo'&&q.volatiles.commanded) {
    a[i]=attack(s,i);
  }
}
function bond(b,p,a) {
  const s=b.p1,m=p.mode;
  if(b.turn===1 && !ordinary(m)) {
    if(m!=='splash')a[0]='move petalblizzard';
    if(m!=='gift')a[1]='move surf';
  }
  for(const [i,q] of s.active.entries())if(live(q)&&allyName(q)==='Flamigo'&&m==='guard'&&
    a[1-i].startsWith('move surf')&&can(s,i,'wideguard')) a[i]='move wideguard';
}
function anger(b,p,a) {
  const s=b.p1, [x,y]=s.active,m=p.mode;
  if(ordinary(m)||!live(x)||!live(y)||!['Crabominable','Camerupt'].includes(allyName(y)))return;
  const prepare=allyName(x)==='Froslass';
  if(prepare&&y.boosts.atk<4&&b.turn<=2&&can(s,0,'frostbreath')) {
    a[0]='move frostbreath -2';
    a[1]=attack(s,1,{boosts:{...y.boosts,atk:6}});
    return;
  }
  if(y.boosts.atk<4)return;
  if(prepare&&b.turn===2&&['manual','psych','guard','both','scrappy','fan'].includes(m)) {
    a[0]=replacement(s,0,m==='fan'?'Flamigo':'Mawile')||a[0];
  }
  if(allyName(x)==='Mawile'&&['psych','guard','both','scrappy','wait'].includes(m)) {
    if(x.boosts.atk<4&&can(s,0,'psychup')) {
      a[0]='move psychup -2';
      if(['guard','both','scrappy'].includes(m)&&can(s,1,'protect')&&!y.volatiles.stall)a[1]='move protect';
    } else if(x.boosts.atk>=4&&['both','scrappy'].includes(m)) {
      a[1]=replacement(s,1,'Flamigo')||a[1];
    }
  }
}
function lock(b,p,a) {
  const s=b.p1,m=p.mode,[x,y]=s.active;
  if (b.turn===1&&['lock','wall','overgrow','lockSong'].includes(m))a[0]='move octolock -2';
  if(b.turn>=2&&live(x)&&live(y)&&allyName(x)==='Grapploct'&&allyName(y)==='Serperior'&&
    ['stall','wall'].includes(m)&&!(b.turn%2)&&can(s,0,'protect')) a[0]='move protect';
  if (live(y)&&allyName(y)==='Serperior'&&can(s,1,'leafstorm')&&y.boosts.spa<4) {
    const foes=s.foe.active.filter(live);
    const target=foes.filter(q=>!q.hasAbility('sapsipper')).sort((u,v)=>
      dex.getEffectiveness('Grass',v)-dex.getEffectiveness('Grass',u))[0];
    if(target)a[1]='move leafstorm '+loc(target);
  }
  if(['song','lockSong'].includes(m))endgame(s,a);
}
function revive(b,p,a) {
  const s=b.p1,[x,y]=s.active,m=p.mode;
  if(ordinary(m)||!live(x)||allyName(x)!=='Glalie'||!can(s,0,'explosion'))return;
  if(b.turn===1) {
    const foes=s.foe.active.filter(live);
    if(m==='select'&&foes.some(t=>has(t,'wideguard')||t.hasAbility('damp')||has(t,'fakeout')&&fakeable(s.active,y)))return;
    a[0]='move explosion';
    a[1]=m==='once'?'move protect':'move revivalblessing';
  } else if(!['return','once'].includes(m) && b.log.some(l=>l.includes('Revival Blessing')&&l.startsWith('|-heal|p1'))) {
    if(!live(y)||y.hasAbility('telepathy')||can(s,1,'protect')) {
      a[0]='move explosion';
      if(live(y)&&can(s,1,'protect'))a[1]='move protect';
    }
  }
}
function transfer(b,p,a) {
  const s=b.p1,[x,y]=s.active,m=p.mode;
  if(ordinary(m)||m==='direct')return;
  if(b.turn===1){
    if(m!=='early') a[0]='move skillswap -2';
    const foe=s.foe.active.filter(live).filter(q=>!q.hasAbility(['goodasgold','defiant','competitive']))[0];
    if(foe)a[1]='move memento '+loc(foe);
  } else if(live(x)&&live(y)) {
    if(allyName(y)==='Chandelure'&&allyName(x)==='Gengar')a[1]=replacement(s,1,'Golisopod')||a[1];
    const armor=s.active.findIndex(q=>allyName(q)==='Golisopod');
    if(armor<0)return;
    const other=1-armor, helper=s.active[other],g=s.active[armor];
    if(['swap','fort','coach'].includes(m)&&helper.hasAbility('flashfire')&&can(s,other,'skillswap')&&!g.hasAbility('flashfire')) {
      a[other]='move skillswap -'+(armor+1);
    }
    if(['bulk','fort','coach'].includes(m)&&!g.activeMoveActions&&can(s,armor,'bulkup'))a[armor]='move bulkup';
    if(m==='coach'&&g.hasAbility('flashfire')) {
      if(allyName(helper)==='Gengar')a[other]=replacement(s,other,'Pawmot')||a[other];
      if(can(s,other,'coaching')&&g.boosts.atk<3)a[other]='move coaching -'+(armor+1);
    }
  }
}
function justice(b,p,a) {
  const m=p.mode,s=b.p1;
  if(ordinary(m)||m==='late')return;
  if(b.turn===1) {
    const single=p.id!=='V009';
    a[0]=single?'move beatup -2':'move brutalswing';
    if(m!=='premature') a[1]=attack(s,1,{noAlly:true,boosts:{...s.active[1].boosts,atk:single?4:1}});
  } else if(b.turn===2&&['swing','cover'].includes(m)&&can(s,1,'brutalswing')) {
    a[1]='move brutalswing';
    if(m==='cover'&&can(s,0,'protect'))a[0]='move protect';
  }
}
const policies={sushi,bond,anger,lock,revive,swap:transfer,justice};
function pilot(b,p) {
  const s=b.p1,m=p.mode;
  const delay=p.family==='justice'&&((b.turn===1&&!['plain','standard','premature'].includes(m))||m==='hold');
  const except=delay?[1]:p.family==='revive'&&m==='hold'?[0]:[];
  const a=orders(s,except,true);
  policies[p.family](b,p,a);
  for(const [i,q] of s.active.entries()) {
    if(!live(q))continue;
    const name=allyName(q);
    if(name==='Indeedee'||name==='Incineroar'||name==='Rillaboom'&&!(p.id==='V009'&&b.turn===1&&!ordinary(m)))support(s,a,i);
  }
  flee(s,a);
  return mega(s,a,except);
}
module.exports={pilot,policies,ordinary,replacement,endgame,support};
