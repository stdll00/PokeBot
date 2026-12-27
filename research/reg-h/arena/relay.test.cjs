'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {game,roster}=require('./bench.cjs');
const {build,candidates,mirrorIds,presets}=require('./relay.cjs');

test('all relay entries are legal and the live presets match the research plans',()=>{
  const ids=[...candidates(),...mirrorIds];
  assert.equal(new Set(ids).size,74);
  for(const id of ids)assert.ok(build(id).packed);
  for(const [id,[key,,,mode]] of Object.entries(presets)){
    const live=roster.find(t=>t.id===id),plan=build(key,mode);
    assert.equal(live.packed,plan.packed);
    assert.equal(live.trigger,plan.trigger);
    assert.deepEqual(structuredClone(live.relay),plan.relay);
  }
});
function opening(t,id){
  const teams=[id,'double'].map(key=>roster.find(r=>r.id===key));
  const b=game.start(teams,[4,6,7,8]);
  t.after(()=>b.destroy());
  const pick=()=>game.decide(b,0,teams);
  const first=pick();
  const protect=game.choices(b.p2).find(p=>game.order(p)==='move protect, move protect');
  game.resolve(b,[first,protect]);
  return {b,first:game.order(first),next:()=>game.order(pick()),helper:b.p1.active[0],ace:b.p1.active[1]};
}
const ranks=p=>['atk','def','spa','spd','spe'].map(k=>p.boosts[k]);

test('White Herb frees the item slot for Symbiosis, then the helper can attack or copy',t=>{
  const a=opening(t,'RL01'),b=opening(t,'RL02');
  for(const {ace,helper} of [a,b]){
    assert.equal(ace.item,'sitrusberry');
    assert.equal(helper.item,'');
    assert.deepEqual(ranks(ace),[2,0,2,0,2]);
  }
  assert.equal(a.first,'move psychic 1, move shellsmash');
  assert.match(a.next(),/^switch 3,/);
  assert.equal(b.first,'move psychup -2, move shellsmash');
  assert.deepEqual(ranks(b.helper),ranks(b.ace));
  assert.match(b.next(),/^move storedpower /);
});
test('Instruct repeats the setup and pays its costs again',t=>{
  const turtle=opening(t,'RL03'),soul=opening(t,'RL10');
  assert.deepEqual(ranks(turtle.ace),[4,-1,4,-1,4]);
  assert.deepEqual(ranks(soul.ace),[2,2,3,2,2]);
  assert.equal(soul.ace.item,'');
  assert.equal(soul.ace.lastItem,'sitrusberry');
  for(const x of [turtle,soul])assert.match(x.next(),/^switch 3,/);
});
test('enemy Decorate and Contrary ally Parting Shot select the intended side',t=>{
  const mirror=opening(t,'RL06');
  assert.equal(mirror.first,'move decorate 1, move storedpower 1 terastallize');
  assert.deepEqual(ranks(mirror.ace),[4,0,4,0,0]);
  assert.deepEqual(ranks(mirror.b.p2.active[0]),[2,0,2,0,0]);
  const squid=opening(t,'RL07');
  assert.equal(squid.first,'move partingshot -2, move superpower 1 terastallize');
  assert.deepEqual(ranks(squid.ace),[1,0,1,0,0]);
  assert.equal(squid.next(),'switch 3, pass');
});
