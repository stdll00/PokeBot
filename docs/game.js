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
    if(errors)throw Object.assign(Error(errors.slice(0,3).join('\n')),{problems:errors});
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
      }else if(team.room){
        // Set Trick Room at once. The partner attacks beside it.
        if(b.turn===1&&can(0,'trickroom'))cmds[0]='move trickroom';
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
  // Sleep and confusion last a hidden number of turns, fixed when they start.
  // A forecast for a person must not know it, so list what is still possible.
  function hiddenTurns(b){
    const out=[];
    for(const s of b.sides)for(const [k,p] of s.pokemon.entries()){
      const left=(longest,spent)=>[2,3,4,5].filter(n=>n<=longest&&n>spent).map(n=>n-spent);
      const st=p.statusState;
      // Rest always lasts the same time, so it is no secret.
      if(p.status==='slp'&&st.source!==p){
        const spent=st.startTime-st.time;
        out.push({n:s.n,k,left:left(4,spent),set:(q,time)=>Object.assign(q.statusState,{time,startTime:time+spent})});
      }
      if(p.volatiles.confusion){
        let spent=0;
        for(const line of b.log){
          if(line.startsWith(`|-start|${p}|confusion`))spent=0;
          else if(line.startsWith(`|-activate|${p}|confusion`))spent++;
        }
        out.push({n:s.n,k,left:left(5,spent),set:(q,time)=>{q.volatiles.confusion.time=time;}});
      }
    }
    return out.filter(h=>h.left.length);
  }
  // Read what happened in a finished rollout. `mons` lists both sides in the
  // order they had before the turn; `first` holds the orders that were given.
  function observe(sim,mons,hp,first,n){
    const find=ident=>{
      const side=ident?.startsWith('p2')?1:0,label=ident?.slice(ident.indexOf(': ')+2);
      return [side,mons[side].findIndex(p=>p.name===label)];
    };
    const key=([side,k])=>side+':'+k;
    const moved=new Set(),early=new Set(),trouble=[];
    let last=null;
    for(const line of sim.log){
      const [,event,who,what,extra='']=line.split('|');
      if(event==='move'){last=key(find(who));moved.add(last);}
      else if(event==='faint'){const id=key(find(who));if(!moved.has(id))early.add(id);}
      else if(event==='cant')trouble.push([key(find(who)),what==='flinch'?'flinch':'stuck']);
      else if(event==='-miss')trouble.push([key(find(who)),'miss']);
      else if(event==='-immune'&&last)trouble.push([last,'immune']);
      else if(event==='-fail'&&last&&key(find(who))===last)trouble.push([last,'fail']);
      else if(event==='-activate'&&last&&/Protect|Wide Guard|Quick Guard|Spiky Shield/.test(what+extra))trouble.push([last,'guard']);
    }
    const ordered=new Set(first.flatMap((pair,side)=>(pair||[]).flatMap((x,k)=>x.id?[side+':'+k]:[])));
    const side=i=>mons[i].map((p,k)=>({
      loss:(hp[i][k]-p.hp)/p.maxhp,ko:hp[i][k]>0&&!p.hp,early:!p.hp&&early.has(i+':'+k)&&ordered.has(i+':'+k),
      boosts:p.hp&&p.isActive?{...p.boosts}:null,
    }));
    return {us:side(n),foe:side(1-n),
      trouble:[...new Set(trouble.filter(([id])=>id.startsWith(n+':')&&ordered.has(id)).map(([id,kind])=>id.slice(2)+':'+kind))],
      tailwind:!!sim.sides[n].sideConditions.tailwind,trickroom:!!sim.field.getPseudoWeather('trickroom')};
  }
  // Play one pair of orders on a copy of the battle, with its own random
  // stream. `turns` counts resolved requests; later turns use the standard AI.
  // Returns null when the copy rejects the orders.
  function forecaster(s,team,opponent,{fair=false}={}){
    const b=s.battle;
    const hidden=fair?hiddenTurns(b):[];
    // Do not roll out using the real RNG, input history or log. Showdown otherwise
    // reuses the log array by reference when restoring a serialized battle.
    const state=b.toJSON();
    return (p,q,seed,{turns=1,reply='normal',watch=false}={})=>{
      const plans=(sim,i)=>baseline(sim.sides[i],i===s.n?team:opponent,i===s.n?'normal':reply,choices(sim.sides[i]));
      // Replacements after U-turn or a faint, chosen by the standard AI.
      const refill=(sim,midTurn)=>{
        while(!sim.ended&&sim.requestState==='switch'&&(!midTurn||sim.queue.list.some(a=>a.choice==='move'))){
          resolve(sim,sim.sides.map((side,i)=>side.requestState?plans(sim,i):null));
        }
      };
      const sim=Battle.fromJSON({...state,prng:seed,prngSeed:seed,log:[],inputLog:[]});
      try{
        for(const [j,h] of hidden.entries()){
          h.set(sim.sides[h.n].pokemon[h.k],h.left[(seed[1]+seed[3]*7+j*3)%h.left.length]);
        }
        const mons=sim.sides.map(side=>[...side.pokemon]),hp=mons.map(list=>list.map(x=>x.hp));
        const first=s.n===0?[p,q]:[q,p];
        try{resolve(sim,first);}
        catch{return null;}
        // U-turn and similar moves pause Showdown for a replacement.
        // Evaluate the remaining attacks too, with no input from the user.
        refill(sim,true);
        // A later turn is only a forecast: if it cannot be played out,
        // score the position reached so far.
        try{
          for(let turn=1;turn<turns&&!sim.ended;turn++){
            refill(sim,false);
            if(sim.ended||sim.requestState!=='move')break;
            resolve(sim,[0,1].map(i=>plans(sim,i)));
            refill(sim,true);
          }
        }catch{}
        const us=sim.sides[s.n];
        const score=sim.ended?(sim.winner===us.name?15:sim.winner?-15:0):utility(us)-utility(us.foe);
        return {score,seen:watch?observe(sim,mons,hp,first,s.n):null};
      }finally{sim.destroy();}
    };
  }
  const rollSeed=(b,j,k)=>[37,533+k*97,b.turn,1181+j*61];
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
    const play=forecaster(s,team,opponent);
    let best=base,bestScore=-Infinity;
    for(const [index,p] of pool.entries()){
      let sum=0,worst=Infinity,counted=0;
      for(const [j,q] of replies.entries())for(let k=0;k<seeds;k++){
        // A reply the copied battle rejects is skipped instead of ending the search.
        const result=play(p,q,rollSeed(b,j,k),{turns:depth});
        if(!result)continue;
        sum+=result.score;counted++;
        worst=Math.min(worst,result.score);
      }
      if(!counted)continue;
      const score=sum/counted+.25*worst+(index===0 ? .15 : 0);
      if(score>bestScore){best=p;bestScore=score;}
    }
    return best;
  }
  // The scripted first turn of a research team, while its leads are in place.
  function opening(b,team){
    return !!team.trigger&&(!team.order||team.order.startsWith('12'))&&b.turn<=(team.stack?.delayed?2:1);
  }
  // Compare several pairs of orders for a person. A generator: it yields
  // {done,total} between rollouts so that the page can keep drawing, and
  // returns the ranked list. The person's own picks are only used to add
  // candidates; the foe's orders are predicted, never read.
  //   picks: the actions chosen so far, null where nothing is chosen
  //   runs:  random streams per predicted reply for the final list
  function* advise(b,i,teams,{picks=[null,null],combo=false,runs=6,keep=5}={}){
    const s=b.sides[i],team=teams[i],opponent=teams[1-i];
    const options=choices(s);
    if(!options.length)return null;
    const forced=s.requestState==='switch';
    const base=baseline(s,team,'expert',options);
    const entries=new Map();
    const add=(pair,tag)=>{
      const id=order(pair);
      if(!entries.has(id))entries.set(id,{pair,tags:new Set(),scores:[],seen:[]});
      if(tag)entries.get(id).tags.add(tag);
      return entries.get(id);
    };
    for(const p of forced?options.slice(0,12):candidates(s,base,options))add(p);
    add(base).bonus=.15;
    if(combo&&!forced&&opening(b,team)){
      // Call it the team's combo only when the script changed the orders.
      const scripted=baseline(s,team,'normal',options);
      if(order(scripted)!==order(baseline(s,{},'normal',options)))add(scripted,'combo');
    }
    const free=[0,1].filter(k=>!options.every(p=>p[k].pass));
    const chosen=free.filter(k=>picks[k]);
    if(chosen.length){
      const fits=options.filter(p=>chosen.every(k=>p[k].cmd===picks[k].cmd));
      if(chosen.length===free.length){if(fits[0])add(fits[0],'own');}
      else if(fits.length){
        const near=fits.find(p=>free.every(k=>picks[k]||p[k].cmd===base[k].cmd))||fits[0];
        for(const p of forced?fits:candidates(s,near,fits).slice(0,6))add(p,'fit');
      }
    }
    // The foe's likely orders: the standard AI with its game plan, and plain attacks.
    const foe=s.foe,other=choices(foe);
    const levels=['normal','easy'];
    let replies=foe.requestState?levels.map(level=>baseline(foe,level==='easy'?{}:opponent,level,other)):[null,null];
    if(!forced&&order(replies[0])===order(replies[1]))replies=replies.slice(0,1);
    const each=Math.round(runs*levels.length/replies.length);
    const play=forecaster(s,team,opponent,{fair:true});
    const roll=(e,j,k)=>{
      // After a replacement, play the next turn as well to see how it stands.
      const result=play(e.pair,replies[j],rollSeed(b,j,k),{turns:forced?2:1,reply:forced?levels[j]:'normal',watch:true});
      if(result){(e.scores[j]||=[])[k]=result.score;e.seen.push(result.seen);}
    };
    const rate=e=>{
      const means=e.scores.filter(Boolean).map(list=>{
        const v=list.filter(x=>x!==undefined);
        return v.reduce((a,x)=>a+x,0)/v.length;
      });
      e.score=means.length?means.reduce((a,x)=>a+x,0)/means.length+.25*Math.min(...means)+(e.bonus||0):-Infinity;
      return e.score;
    };
    const byScore=(a,c)=>c.score-a.score;
    let list=[...entries.values()],done=0;
    const near=forced?0:20;
    let total=(list.length+near)*replies.length+(keep+2)*replies.length*(each-1);
    for(const e of list){
      for(const j of replies.keys()){roll(e,j,0);yield {done:++done,total};}
      rate(e);
    }
    list=list.filter(e=>e.score>-Infinity).sort(byScore);
    // The first list holds few of the possible pairs. Keep one action of the
    // two best and try others beside it, so that a good mix is not missed.
    if(!forced){
      for(const {pair} of list.slice(0,2))for(const k of free){
        const beside=options.filter(p=>p[1-k].cmd===pair[1-k].cmd);
        for(const p of candidates(s,pair,beside).slice(0,6)){
          if(entries.has(order(p)))continue;
          const e=add(p);
          for(const j of replies.keys()){roll(e,j,0);yield {done:++done,total};}
          rate(e);
        }
      }
      list=[...entries.values()].filter(e=>e.score>-Infinity).sort(byScore);
    }
    if(chosen.length&&chosen.length<free.length){
      for(const e of list)if(chosen.every(k=>e.pair[k].cmd===picks[k].cmd))e.tags.add('fit');
    }
    const fit=list.find(e=>e.tags.has('fit'));
    for(const e of list)if(e!==fit)e.tags.delete('fit');
    list=list.filter((e,k)=>k<keep||e.tags.size);
    total=done+list.length*replies.length*(each-1);
    for(const e of list){
      for(const j of replies.keys())for(let k=1;k<each;k++){roll(e,j,k);yield {done:++done,total};}
      rate(e);
    }
    list.sort(byScore);
    const top=list[0];
    for(const e of list){
      // Both lists used the same random streams, so compare run by run.
      const d=e.scores.flatMap((v,j)=>(v||[]).flatMap((x,k)=>top.scores[j]?.[k]===undefined||x===undefined?[]:[top.scores[j][k]-x]));
      const mean=d.reduce((a,x)=>a+x,0)/(d.length||1);
      const sd=Math.sqrt(d.reduce((a,x)=>a+(x-mean)**2,0)/Math.max(1,d.length-1));
      e.gap=top.score-e.score;
      e.noise=sd/Math.sqrt(d.length||1);
    }
    return {forced,replies:replies.filter(Boolean),
      list:list.map(e=>({pair:e.pair,tags:[...e.tags],score:e.score,gap:e.gap,noise:e.noise,runs:e.seen.length,seen:e.seen}))};
  }
  // Damage of every move as Showdown calculates it, for the position before
  // the turn: lowest and highest roll, no critical hit. Returns
  // out[slot][tera][move id][target loc], where tera is the user's own Tera.
  // An ally hit after its own Tera in the same turn is under `.tera`. `.wait`
  // marks a move that only charges this turn.
  function damages(b,i){
    const state=b.toJSON(),out=[{},{}];
    const s=b.sides[i];
    if(s.requestState!=='move')return out;
    const canTera=k=>active(s.active[k])&&s.activeRequest.active[k]?.canTerastallize;
    for(const teraSlot of [-1,0,1]){
      if(teraSlot>=0&&!canTera(teraSlot))continue;
      const sim=Battle.fromJSON({...state,prng:[1,2,3,4],prngSeed:[1,2,3,4],log:[],inputLog:[]});
      try{
        const us=sim.sides[i].active,foes=sim.sides[1-i].active;
        // The copy starts with an empty log, so no earlier move line is there to mark.
        sim.lastMoveLine=-1;
        // Berries and gems change the numbers but must stay for the next move.
        for(const q of sim.getAllActive()){q.eatItem=()=>true;q.useItem=()=>true;}
        if(teraSlot>=0)sim.actions.terastallize(us[teraSlot]);
        for(const [k,user] of us.entries()){
          if(!active(user))continue;
          const own=teraSlot===k,allyOnly=teraSlot>=0&&!own;
          const moves=out[k][own]||={};
          for(const m of user.moveSlots){
            if(Dex.moves.get(m.id).category==='Status')continue;
            const found=moves[m.id]||={};
            for(const loc of allyOnly?[k?-1:-2]:[1,2,k?-1:-2]){
              const t=(loc>0?foes:us)[Math.abs(loc)-1];
              if(!active(t))continue;
              let d=null;
              // A charging move raises stats first and may only hit next turn.
              const kept={...user.boosts},ready=!!user.volatiles[m.id];
              try{d=estimate(sim,user,t,m.id,ready);}catch{}
              user.boosts=kept;
              if(!ready){delete user.volatiles.twoturnmove;delete user.volatiles[m.id];}
              if(!d)continue;
              if(!allyOnly)found[loc]=d;
              else if(found[loc])found[loc].tera=d;
            }
          }
        }
      }finally{sim.destroy();}
    }
    return out;
  }
  function estimate(sim,p,t,id,ready){
    let move=sim.dex.getActiveMove(id);
    sim.setActiveMove(move,p,t);
    const wait=!!move.flags.charge&&!ready&&sim.singleEvent('TryMove',move,null,p,t,move)===null;
    sim.singleEvent('ModifyType',move,null,p,t,move,move);
    sim.singleEvent('ModifyMove',move,null,p,t,move,move);
    move=sim.runEvent('ModifyType',p,t,move,move);
    move=sim.runEvent('ModifyMove',p,t,move,move);
    move.priority=sim.runEvent('ModifyPriority',p,t,move,move.priority);
    if(id==='fling'){
      const thrown=p.getItem();
      if(!thrown.fling)return null;
      move.basePower=thrown.fling.basePower;
    }
    const none={min:0,max:0,effect:'none',sure:false,maybe:false};
    if(['fakeout','firstimpression'].includes(id)&&p.activeMoveActions>0)return none;
    if(move.ignoreImmunity===undefined)move.ignoreImmunity=false;
    if(!t.runImmunity(move.type)&&move.ignoreImmunity!==true&&!move.ignoreImmunity?.[move.type])return none;
    if(!sim.runEvent('TryMove',p,t,move)||!sim.runEvent('TryHit',t,p,move))return none;
    const near=p.adjacentFoes().filter(active).length+(move.target==='allAdjacent'?p.adjacentAllies().filter(active).length:0);
    move.spreadHit=['allAdjacent','allAdjacentFoes'].includes(move.target)&&near>1;
    if(move.willCrit===undefined)move.willCrit=false;
    // The simulator makes the user of Final Gambit faint while it computes damage.
    if(id==='finalgambit'){move.damageCallback=null;move.damage=p.hp;}
    const hits=Array.isArray(move.multihit)?[p.hasItem('loadeddice')?4:move.multihit[0],move.multihit[1]]:[move.multihit||1,move.multihit||1];
    const total=(roll,n)=>{
      sim.randomizer=d=>sim.trunc(sim.trunc(d*roll)/100);
      let sum=0;
      for(move.hit=1;move.hit<=n;move.hit++)sum+=sim.actions.getDamage(p,t,move,true)||0;
      return sum;
    };
    const min=total(85,hits[0]),max=total(100,hits[1]);
    if(!max)return null;
    const mod=t.getMoveHitData(move).typeMod||0;
    // A full-HP Focus Sash or Sturdy survives a single hit.
    const holds=hits[1]===1&&t.hp===t.maxhp&&(t.hasItem('focussash')||t.hasAbility('sturdy')&&!move.ignoreAbility);
    return {min:min/t.maxhp,max:max/t.maxhp,wait,effect:mod>0?'super':mod<0?'weak':'',holds:holds&&max>=t.hp,
      sure:!holds&&min>=t.hp,maybe:!holds&&max>=t.hp};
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
      level=opening(b,teams[i])?'normal':'expert';
      // Trick Room teams fix only the setter's move and search the partner's.
      const set=level==='normal'&&teams[i].room&&s.requestState==='move'?
        options.filter(p=>p[0].id==='trickroom'&&!p[0].tera):[];
      if(set.length)return search(s,baseline(s,teams[i],'expert',set),set,teams[i],teams[1-i]);
    }
    const base=baseline(s,teams[i],level,options);
    if(level!=='expert'||s.requestState!=='move')return base;
    return search(s,base,options,teams[i],teams[1-i]);
  }
  return {start,custom,choices,decide,advise,damages,resolve,order,formatid};
}
if(typeof module==='object')module.exports=createArena;
