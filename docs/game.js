'use strict';
// Only the resolver receives the human orders. The AI runs before either
// side has submitted choices to the battle, even in pass-and-play mode.
// options tune the expert search for experiments (arena/versus.cjs --tuning).
// The defaults are what the site uses: one turn, two predicted replies, one seed.
function createArena(core,options={}) {
  const {Battle,Teams,TeamValidator,Dex,toID,counter,danger,active,attack,rank,endgame,noSpread}=core;
  const formatid='gen9vgc2024regh';
  const pass={cmd:'pass',pass:true};
  const occupied=p=>p && !p.fainted;
  const move=(id,target=0,tera=false)=>({
    id,target,tera,cmd:'move '+id+(target?' '+target:'')+(tera?' terastallize':'')
  });
  const order=pair=>pair.map(v=>v.cmd).join(', ');
  function custom(text){
    if(!text.trim()||text.length>16000)throw Error('4〜6匹分の Showdown テキストを入力してください。');
    const team=Teams.import(text);
    if(!team||team.length<4||team.length>6)throw Error('4〜6匹を登録し、先頭の4匹で対戦します。');
    for(const set of team){
      set.name=set.species;
      set.level=50;
      if(!Dex.species.get(set.species).exists||!set.moves?.length)throw Error('ポケモンと技の英語名を確認してください。');
    }
    const errors=TeamValidator.get(formatid).validateTeam(team);
    if(errors)throw Error(errors.slice(0,3).join('\n'));
    return {id:'custom',title:'マイチーム',packed:Teams.pack(team),hint:'選出順に並べた4匹を使用します。'};
  }
  function start(plans,seed){
    const b=new Battle({formatid,seed});
    plans.forEach((team,i)=>b.setPlayer('p'+(i+1),{name:'P'+(i+1),team:team.packed}));
    for(const [i,team] of plans.entries()){
      if(!b.choose('p'+(i+1),'team '+(team.order||'1234').slice(0,4)))throw Error(b.sides[i].choice.error);
    }
    return b;
  }
  function targets(p,m){
    if(!p.battle.actions.targetTypeChoices(m.target))return [0];
    const locs=[1,2,-1,-2].filter(loc=>{
      const q=(loc>0?p.side.foe:p.side).active[Math.abs(loc)-1];
      return active(q)&&p.battle.validTargetLoc(loc,p,m.target);
    });
    // Ally-only moves with an empty ally slot are legal but will fail.
    return locs.length?locs:[p.position-2];
  }
  function slots(s,i) {
    const p=s.active[i],req=s.activeRequest;
    if(!s.requestState)return [pass];
    const forced=s.requestState==='switch';
    if(forced?!req.forceSwitch[i]:!active(p))return [pass];
    const revival=!!s.slotConditions[i].revivalblessing;
    const result=[];
    if(forced||(!p.trapped&&!req.active[i].trapped)){
      for(const [k,q] of s.pokemon.entries()){
        if(revival?q.fainted:k>=2&&occupied(q))result.push({swap:k+1,revival,cmd:'switch '+(k+1)});
      }
    }
    if(forced){
      const seats=req.forceSwitch.filter(Boolean).length;
      if(!revival&&seats>result.length)result.push(pass);
    }else{
      for(const m of req.active[i].moves){
        if(m.disabled)continue;
        // Locked continuations (e.g. Electro Shot) lack a target type.
        // The simulator resolves slot 1 with its stored original target.
        if(!m.target){
          result.push({id:m.id,locked:true,cmd:'move 1'});
          continue;
        }
        for(const loc of targets(p,m)){
          result.push(move(m.id,loc));
          if(req.active[i].canTerastallize)result.push(move(m.id,loc,true));
        }
      }
    }
    return result;
  }
  function choices(s){
    if(!s.requestState)return [];
    const a=slots(s,0),b=slots(s,1),pairs=[];
    for(const x of a)for(const y of b){
      if(x.tera&&y.tera||x.swap&&x.swap===y.swap)continue;
      if(x.pass&&y.pass&&s.requestState==='switch')continue;
      pairs.push([x,y]);
    }
    return pairs;
  }
  function resolve(b,orders){
    const need=b.sides.map(s=>!!s.requestState);
    for(const [i,s] of b.sides.entries()){
      if(!need[i])continue;
      if(!orders[i]||!b.choose(s.id,order(orders[i]))){
        throw Error(s.choice.error||'行動を選び直してください。');
      }
    }
  }
  function switchScore(s,option){
    if(!option.swap)return 0;
    const q=s.pokemon[option.swap-1];
    if(option.revival)return q.moveSlots.some(m=>m.id==='explosion')?10:1;
    const foes=s.foe.active.filter(active);
    const best=Math.max(0,...q.moveSlots.flatMap(m=>{
      const move=Dex.moves.get(m.id);
      return move.category==='Status'?[]:foes.map(t=>rank(q,t,move,false,q.terastallized));
    }));
    return best+q.hp/q.maxhp-danger(q,foes)*.55+(q.hasAbility('costar')?1:0);
  }
  const bestBy=(list,score)=>list.map(x=>[x,score(x)]).sort((a,b)=>b[1]-a[1])[0][0];
  const pivotMoves=['uturn','flipturn','voltswitch'];
  // For these teams Simple Beam goes on the booster, before its setup.
  // The Endure variant starts with Tatsugiri and switches in the target.
  function stackPlan(s,stack,cmds,can){
    const [left,right]=s.active;
    const {helper,ace,delayed,setup,beam}=stack;
    if(!active(left)||!active(right)||left.species.id!==helper)return;
    const turn=s.battle.turn;
    const swap=id=>s.pokemon.findIndex((p,i)=>i>=2&&occupied(p)&&p.species.id===id)+1;
    if(delayed&&turn===1&&right.species.id==='tatsugiri'){
      if(can(0,'protect'))cmds[0]='move protect';
      if(can(1,'endure'))cmds[1]='move endure';
      return;
    }
    const entering=delayed&&turn===2&&right.species.id==='tatsugiri'&&swap(ace);
    if(entering)cmds[1]='switch '+entering;
    else if(right.species.id!==ace)return;
    if(turn===(delayed?2:1)){
      if(beam&&can(0,'simplebeam'))cmds[0]='move simplebeam -2';
      if(!entering&&setup&&can(1,setup))cmds[1]='move '+setup;
    }else if(turn===(delayed?3:2)){
      if(delayed&&setup&&can(1,setup))cmds[1]='move '+setup;
      const next=ace==='dondozo'?swap('tatsugiri'):Object.values(right.boosts).some(x=>x>0)&&swap('flamigo');
      if(next)cmds[0]='switch '+next;
    }
  }
  function relayPlan(s,team,cmds,can){
    const {helper,ace,support,move,ally,setup,ghost,copy}=team.relay;
    const [l,r]=s.active;
    if(l.species.id!==helper)return;
    if(r.species.id!==ace){
      if(can(0,'decorate')&&cmds[0].startsWith('move decorate'))cmds[0]='move decorate -2';
      return;
    }
    const turn=s.battle.turn;
    const tera=i=>s.activeRequest.active[i].canTerastallize?' terastallize':'';
    if(turn===1){
      const foes=s.foe.active.filter(active);
      const m=Dex.moves.get(move);
      const target=foes.slice().sort((a,b)=>rank(r,b,m,false,r.teraType)-rank(r,a,m,false,r.teraType))[0].position+1;
      if(support&&can(0,team.trigger)){
        cmds[0]='move '+team.trigger+' '+(ally?-2:target);
      }
      cmds[0]=cmds[0].replace(' terastallize','')+(ghost?tera(0):'');
      if(can(1,move)){
        cmds[1]='move '+move+(s.battle.actions.targetTypeChoices(m.target)?' '+target:'')+
          (setup||ghost?'':tera(1));
      }
    }else if(copy&&turn===2&&Object.values(r.boosts).some(x=>x>0)){
      const next=s.pokemon.findIndex((p,i)=>i>=2&&occupied(p)&&p.species.id==='flamigo');
      if(next>=2&&!l.trapped)cmds[0]='switch '+(next+1);
    }else if(support&&can(0,team.trigger)&&!setup&&team.trigger!=='partingshot'){
      // Choice-locked Decorate must never accidentally strengthen a foe.
      cmds[0]='move '+team.trigger+' -2';
    }
  }
  function plan(s,team,level){
    const b=s.battle;
    const bot={p2:s,turn:b.turn,field:b.field};
    const cmds=level==='easy'?[attack(s,0),attack(s,1)]:counter(bot,{aware:level==='expert'});
    const [l,r]=s.active;
    const can=(i,id)=>s.activeRequest.active[i]?.moves.some(m=>m.id===id&&!m.disabled);
    const together=active(l)&&active(r);
    // Only use a scripted opening if the two original leads are still in place.
    if(team.trigger&&(!team.order||team.order.startsWith('12'))&&together){
      if(team.relay){
        relayPlan(s,team,cmds,can);
      }else if(team.stack){
        stackPlan(s,team.stack,cmds,can);
      }else if(team.id==='B006'&&l.species.id==='shiftry'&&r.species.id==='rabsca'&&can(0,'explosion')){
        cmds[0]='move explosion'+(s.activeRequest.active[0].canTerastallize?' terastallize':'');
        cmds[1]=can(1,'revivalblessing')?'move revivalblessing':'move protect';
      }else if(can(0,team.trigger)&&(b.turn===1||b.turn===2&&team.id==='L102')&&team.id!=='B006'){
        cmds[0]='move '+team.trigger+(team.trigger==='surf'?'':' -2');
        const forecast=Object.create(r);
        forecast.boosts={...r.boosts};
        if(r.hasItem('weaknesspolicy')){
          forecast.item='';
          forecast.boosts.atk+=2;
          forecast.boosts.spa+=2;
        }
        if(r.hasAbility('angerpoint'))forecast.boosts.atk=6;
        if(pivotMoves.includes(team.trigger)){
          if(r.hasAbility('rattled')&&team.trigger==='uturn')forecast.boosts.spe++;
          if(r.hasAbility('weakarmor')&&team.trigger!=='voltswitch')forecast.boosts.spe+=2;
        }
        const tera=!!s.activeRequest.active[1].canTerastallize;
        const boom=team.id==='J001'&&!s.foe.active.filter(active).some(t=>
          t.hasType(['Ghost','Rock','Steel'])||['Ghost','Rock','Steel'].includes(t.teraType)||
          t.hasAbility('damp')||t.moveSlots.some(m=>m.id==='wideguard'));
        cmds[1]=(boom?'move explosion':attack(s,1,noSpread,tera,forecast))+(tera?' terastallize':'');
      }else if(team.id==='J008'&&b.turn===2&&r.boosts.spa>=2&&can(0,'psychup')){
        cmds[0]='move psychup -2';
      }
    }
    if(team.id==='B006')endgame(s,cmds);
    return cmds;
  }
  function baseline(s,team,level,options){
    if(s.requestState==='switch'){
      if(team.relay?.copy&&(!team.order||team.order.startsWith('12'))&&active(s.active[1])&&
        s.active[1].species.id===team.relay.ace&&Object.values(s.active[1].boosts).some(x=>x>0)){
        const entry=options.find(([a])=>a.swap&&s.pokemon[a.swap-1].species.id==='flamigo');
        if(entry)return entry;
      }
      if(team.stack&&(!team.order||team.order.startsWith('12'))){
        const partner=s.active.find(active);
        const id=partner?.species.id;
        let next='';
        if(id==='tatsugiri')next='dondozo';
        if(id===team.stack.ace){
          const fish=id==='dondozo'&&s.pokemon.slice(2).some(q=>occupied(q)&&q.species.id==='tatsugiri');
          if(fish)next='tatsugiri';
          else if(Object.values(partner.boosts).some(x=>x>0))next='flamigo';
        }
        const entry=next&&options.find(p=>p.some(a=>a.swap&&s.pokemon[a.swap-1].species.id===next));
        if(entry)return entry;
      }
      // Bring in Costar before the next move resolves, even when the other
      // reserve would have a better matchup without the copied stages.
      if(pivotMoves.includes(team.trigger)&&s.battle.turn===1&&s.active[1]?.boosts.atk>0){
        const copy=options.find(([a])=>a.swap&&!a.revival&&s.pokemon[a.swap-1].ability==='costar');
        if(copy)return copy;
      }
      return bestBy(options,p=>p.reduce((sum,x)=>sum+switchScore(s,x),0));
    }
    const cmds=plan(s,team,level);
    return bestBy(options,p=>p.reduce((sum,x,i)=>{
      const base=v=>v.replace(' terastallize','');
      return sum+(x.cmd===cmds[i]?20:base(x.cmd)===base(cmds[i])?15:x.tera||x.swap||x.target<0?-2:0);
    },0));
  }
  function utility(s){
    let value=0;
    for(const p of s.pokemon){
      if(!p.hp)continue;
      value+=1.05+p.hp/p.maxhp;
      if(p.status==='slp'||p.status==='frz')value-=.54;
      else if(p.status&&!p.hasAbility('guts'))value-=.2;
      if(!p.isActive)continue;
      const {atk,spa,spe,def,spd}=p.boosts;
      const power=p.storedStats.atk>p.storedStats.spa?atk:spa;
      value+=(Math.min(3,power)*.18+Math.min(2,spe)*.13+(def+spd)*.065)*Math.sqrt(p.hp/p.maxhp);
      if(p.volatiles.perishsong)value-=.7;
      if(p.volatiles.confusion)value-=.14;
    }
    if(s.sideConditions.tailwind)value+=.46;
    if(s.sideConditions.auroraveil)value+=.4;
    if(s.pokemon.some(p=>p.terastallized))value-=.13;
    const speed=t=>Math.max(0,...t.active.filter(active).map(q=>q.speed));
    value+=Math.sign(speed(s)-speed(s.foe))*(s.battle.field.getPseudoWeather('trickroom')?-.14:.14);
    return value;
  }
  // Rank individual actions to keep the joint search small enough for a phone.
  function candidates(s,base,options){
    const cache=new Map();
    function value(a,i){
      if(cache.has(a))return cache.get(a);
      const p=s.active[i];
      let v=0;
      if(a.pass)v=1;
      else if(a.swap)v=.25+.25*switchScore(s,a);
      else{
        const m=Dex.moves.get(a.id);
        if(m.category==='Status'){
          v=['protect','spikyshield'].includes(a.id)&&!p.volatiles.stall ? .6 : .18;
        }else if(a.target<0)v=-3;
        else{
          const targets=a.target?[s.foe.active[a.target-1]]:s.foe.active.filter(active);
          v=targets.reduce((sum,t)=>sum+rank(p,t,m,targets.length>1,a.tera?p.teraType:p.terastallized),0);
          if(m.target==='allAdjacent'&&active(s.active[1-i]))v-=.5;
        }
      }
      if(a.tera)v-=.18;
      if(a.cmd===base[i].cmd)v+=.4;
      cache.set(a,v);
      return v;
    }
    const sorted=options.map(p=>({p,score:value(p[0],0)+value(p[1],1)})).sort((a,b)=>b.score-a.score);
    const out=new Map();
    const add=p=>{if(p)out.set(order(p),p);};
    add(base);
    add(sorted[0].p);
    for(const i of [0,1]){
      for(const predicate of [
        a=>a.tera,
        a=>a.swap,
        a=>['protect','spikyshield'].includes(a.id)&&!s.active[i].volatiles.stall,
        a=>a.target>0&&a.target!==base[i].target,
      ])add(sorted.find(v=>predicate(v.p[i]))?.p);
    }
    for(const {p} of sorted.slice(0,6))add(p);
    return [...out.values()].slice(0,11);
  }
  // depth: turns played out per rollout; extra: further foe replies beyond the
  // predicted and simple ones; seeds: random streams per reply.
  const {depth=1,extra=0,seeds=1}=options;
  function search(s,base,options,team,opponent){
    const b=s.battle;
    const pool=candidates(s,base,options);
    const foe=s.foe,other=choices(foe);
    const predicted=baseline(foe,opponent,'normal',other);
    const replies=[predicted,baseline(foe,{},'easy',other)];
    if(extra){
      const seen=new Set(replies.map(order));
      for(const q of candidates(foe,predicted,other)){
        if(replies.length>=2+extra)break;
        if(!seen.has(order(q))){seen.add(order(q));replies.push(q);}
      }
    }
    const plans=(sim,i)=>baseline(sim.sides[i],i===s.n?team:opponent,'normal',choices(sim.sides[i]));
    // Replacements after U-turn or a faint, chosen by the standard AI.
    const refill=(sim,midTurn)=>{
      while(!sim.ended&&sim.requestState==='switch'&&(!midTurn||sim.queue.list.some(a=>a.choice==='move'))){
        resolve(sim,sim.sides.map((side,i)=>side.requestState?plans(sim,i):null));
      }
    };
    // Do not roll out using the real RNG, input history or log. Showdown otherwise
    // reuses the log array by reference when restoring a serialized battle.
    const state=b.toJSON();
    let best=base,bestScore=-Infinity;
    for(const [index,p] of pool.entries()){
      let sum=0,worst=Infinity,counted=0;
      for(const [j,q] of replies.entries())for(let k=0;k<seeds;k++){
        const seed=[37,533+k*97,b.turn,1181+j*61];
        const sim=Battle.fromJSON({...state,prng:seed,prngSeed:seed,log:[],inputLog:[]});
        try{
          // A reply the copied battle rejects is skipped instead of ending the search.
          try{resolve(sim,s.n===0?[p,q]:[q,p]);}
          catch{continue;}
          // U-turn and similar moves pause Showdown for a replacement.
          // Evaluate the remaining attacks too, with no input from the user.
          refill(sim,true);
          // A later turn is only a forecast: if it cannot be played out,
          // score the position reached so far.
          try{
            for(let turn=1;turn<depth&&!sim.ended;turn++){
              refill(sim,false);
              if(sim.ended||sim.requestState!=='move')break;
              resolve(sim,[0,1].map(i=>plans(sim,i)));
              refill(sim,true);
            }
          }catch{}
          const us=sim.sides[s.n];
          const score=sim.ended?(sim.winner===us.name?15:sim.winner?-15:0):utility(us)-utility(us.foe);
          sum+=score;counted++;
          worst=Math.min(worst,score);
        }finally{sim.destroy();}
      }
      if(!counted)continue;
      const score=sum/counted+.25*worst+(index===0 ? .15 : 0);
      if(score>bestScore){best=p;bestScore=score;}
    }
    return best;
  }
  function decide(b,i,teams,level='normal'){
    const s=b.sides[i];
    if(!s.requestState)return null;
    const options=choices(s);
    if(!options.length)throw Error('No legal pair: '+s.id+' '+s.requestState);
    if(options.length===1)return options[0];
    // Preserve the preset's opening before handing play to the existing
    // search. The delayed Commander plan needs a second turn for Simple Beam.
    if(level==='combo'){
      const t=teams[i],turns=t.stack?.delayed?2:1;
      const opening=t.trigger&&(!t.order||t.order.startsWith('12'))&&b.turn<=turns;
      level=opening?'normal':'expert';
    }
    const base=baseline(s,teams[i],level,options);
    if(level!=='expert'||s.requestState!=='move')return base;
    return search(s,base,options,teams[i],teams[1-i]);
  }
  return {start,custom,choices,decide,resolve,order,formatid};
}
if(typeof module==='object')module.exports=createArena;
