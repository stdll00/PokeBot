'use strict';
// The suggestion panel's engine: engine.advise and engine.damages.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game,roster}=require('./bench.cjs');
const team=id=>roster.find(t=>t.id===id);
function finish(work){
  let step;
  do step=work.next();while(!step.done);
  return step.value;
}
const summary=(b,result)=>result.list.map(e=>[game.order(e.pair),e.score,e.tags.join()]);
function started(ids,turns=0,seed=[3,1,4,1]){
  const teams=ids.map(team),b=game.start(teams,seed);
  for(let n=0;n<turns;n++)game.resolve(b,teams.map((_,i)=>game.decide(b,i,teams,'normal')));
  return {teams,b};
}
test('suggestions are ranked, counted per run, and leave the battle untouched',()=>{
  const {teams,b}=started(['J040','rain']);
  const before=JSON.stringify(b.toJSON());
  const result=finish(game.advise(b,0,teams,{combo:true}));
  assert.equal(JSON.stringify(b.toJSON()),before);
  assert.ok(result.list.length>=3);
  const scores=result.list.map(e=>e.score);
  assert.deepEqual(scores,scores.toSorted((a,c)=>c-a));
  const legal=new Set(game.choices(b.p1).map(game.order));
  for(const e of result.list){
    assert.ok(legal.has(game.order(e.pair)));
    assert.equal(e.runs,12);
    assert.equal(e.seen.length,e.runs);
  }
  assert.equal(result.list[0].gap,0);
  const combo=result.list.find(e=>e.tags.includes('combo'));
  assert.equal(game.order(combo.pair),game.order(game.decide(b,0,teams,'combo')));
  b.destroy();
});
test('the player\'s own choice is compared, whole or half',()=>{
  const {teams,b}=started(['swift','sun']);
  const options=game.choices(b.p1),own=options.at(-1);
  const whole=finish(game.advise(b,0,teams,{picks:own}));
  assert.ok(whole.list.some(e=>e.tags.includes('own')&&game.order(e.pair)===game.order(own)));
  const half=finish(game.advise(b,0,teams,{picks:[own[0],null]}));
  assert.ok(half.list.some(e=>e.tags.includes('fit')&&e.pair[0].cmd===own[0].cmd));
  b.destroy();
});
// Seen on the public site: Protect beside Brave Bird was the best pair, but it
// was offered only after Protect had been picked by hand.
test('the best pair is found without picking half of it first',()=>{
  const teams=[{...team('J040'),order:'4312'},team('rain')],b=game.start(teams,[1,2,3,4]);
  const [pelipper,archaludon]=b.p2.active;
  pelipper.sethp(49);archaludon.sethp(127);
  b.actions.terastallize(archaludon);
  Object.assign(archaludon.boosts,{def:1,spa:1});
  for(const a of b.p1.activeRequest.active)delete a.canTerastallize;
  const protect=game.choices(b.p1).map(p=>p[0]).find(x=>x.id==='protect');
  const best=picks=>game.order(finish(game.advise(b,0,teams,{picks})).list[0].pair);
  assert.equal(best([protect,null]),'move protect, move bravebird 1');
  assert.equal(best([null,null]),'move protect, move bravebird 1');
  b.destroy();
});
test('suggestions do not see the real random stream or how long sleep and confusion last',()=>{
  const {teams,b}=started(['swift','sun'],1);
  const foe=b.p2.active.find(p=>p.hp),mine=b.p1.active.find(p=>p.hp);
  assert.equal(b.requestState,'move');
  foe.setStatus('slp',mine);
  mine.addVolatile('confusion',foe);
  assert.equal(foe.status,'slp');
  const run=(sleep,confusion,seed)=>{
    Object.assign(foe.statusState,{startTime:sleep,time:sleep});
    mine.volatiles.confusion.time=confusion;
    b.prng.setSeed?.(seed);
    return summary(b,finish(game.advise(b,0,teams)));
  };
  const first=run(2,2,[1,2,3,4]);
  assert.deepEqual(run(4,5,[9,8,7,6]),first);
  b.destroy();
});
test('forced replacements are compared too',()=>{
  const {teams,b}=started(['swift','sun']);
  while(!b.ended&&!(b.p1.requestState==='switch'&&game.choices(b.p1).length>1)){
    game.resolve(b,teams.map((_,i)=>game.decide(b,i,teams,'normal')));
  }
  assert.equal(b.p1.requestState,'switch');
  const result=finish(game.advise(b,0,teams));
  assert.ok(result.forced);
  assert.ok(result.list.length>=2);
  assert.ok(result.list.every(e=>e.pair.some(x=>x.swap)));
  b.destroy();
});
// The first move of a turn meets the position that damages() describes, so
// its real damage has to fall inside the range.
test('damage ranges contain what the simulator then deals',()=>{
  let checked=0;
  const others=roster.filter(t=>!t.trigger);
  for(let g=0;g<24;g++){
    const teams=[others[g%24],others[(g*7+5)%24]],b=game.start(teams,[2,g,8,1]);
    for(let n=0;n<16&&!b.ended;n++){
      const plans=teams.map((_,i)=>game.decide(b,i,teams,'normal'));
      if(b.requestState!=='move'){game.resolve(b,plans);continue;}
      const ranges=[0,1].map(i=>game.damages(b,i)),length=b.log.length;
      const hp=new Map(b.sides.flatMap(s=>s.active.map((p,k)=>[s.id+'ab'[k],{hp:p.hp,max:p.maxhp}])));
      game.resolve(b,plans);
      // Keep the exact HP line of each split pair and drop the percentage.
      const log=b.log.slice(length).filter((l,k,all)=>!l.startsWith('|split|')&&!all[k-2]?.startsWith('|split|'));
      const at=log.findIndex(l=>l.startsWith('|move|'));
      if(at<0||log.slice(0,at).some(l=>/^\|(switch|cant|-weather|-field|-boost|-enditem|-damage|-heal)/.test(l)))continue;
      const end=log.findIndex((l,k)=>k>at&&(l.startsWith('|move|')||l==='|'));
      const part=log.slice(at+1,end<0?undefined:end),who=log[at].split('|')[2];
      const i=who[1]-1,k=who[2]==='a'?0:1,x=plans[i][k];
      for(const line of part.filter(l=>l.startsWith('|-damage|')&&!l.includes('[from]'))){
        const id=line.split('|')[2],slot=id.slice(0,3),j=id[1]-1,t=slot[2]==='a'?0:1;
        const same=part.filter(l=>l.startsWith('|-damage|'+id)&&!l.includes('[from]')).length;
        if(same>1||part.some(l=>l.startsWith('|-crit|'+id)||l.startsWith('|-enditem|'+id)||l.startsWith('|-heal|'+id))||plans[j]?.[t]?.tera)continue;
        const d=ranges[i][k][!!x.tera]?.[x.id]?.[(i===j?-1:1)*(t+1)];
        assert.ok(d,`${x.id} has no range`);
        const {hp:full,max}=hp.get(slot),dealt=(full-parseInt(line.split('|')[3],10))/max,cap=full/max;
        assert.ok(dealt>=Math.min(cap,d.min)-1e-9&&dealt<=Math.min(cap,d.max)+1e-9,
          `${teams.map(t=>t.id)} turn ${b.turn} ${x.id}: ${dealt} not in ${d.min}..${d.max}`);
        if(d.sure)assert.equal(dealt,cap);
        checked++;
      }
    }
    b.destroy();
  }
  assert.ok(checked>=60,`only ${checked} hits checked`);
});
