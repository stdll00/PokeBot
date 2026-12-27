'use strict';
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const {scenarios}=require('./validate.cjs');
const {flag}=require('./events.cjs');
const {test:observed}=require('./witness.cjs');
const {explain}=require('./repeat.cjs');
const {list,entry,takeSecond}=require('./confirm.cjs');
const trial=require('./trial.cjs');
function replay(info,phase,n,series,id,rep){
  const {opponent,seed}=scenarios(phase,n,series).find(t=>t.board.id===id).sample[rep-1];
  return mode=>info.simulate(opponent,mode,seed);
}
const plan=(name,id)=>entry(list(path.join(__dirname,name+'-confirm.csv')).find(p=>p.id===id));
test('Decidueye triggers both boosts and Costar converts a KO',()=>{
  const game=replay(plan('sneak','U029'),'hard',16,14,'sand',10);
  const mask=game('select');
  for(const key of ['win','policy','ability','hit'])assert(mask&flag[key],key);
  assert(observed(mask,'costar')&&observed(mask,'copyKO'));
  for(const mode of ['plain','standard','scrappy'])assert(!(game(mode)&flag.win),mode);
});
test('Three successful Explosions include a revival and are counted once per game',()=>{
  const game=replay(plan('extra','B006'),'hard',8,16,'room',1);
  const mask=game('loopSong');
  for(const key of ['win','boom','double','revive'])assert(mask&flag[key],key);
  assert(observed(mask,'third')&&observed(mask,'reviveBoom'));
  assert(!observed(game('twice'),'third'));
});
test('A second Surf benefits Storm Drain, without direct damage to the ally',()=>{
  const game=replay(trial.entry(trial.list().find(p=>p.id==='L102')),'final',8,6,'F2409-02',1);
  const a=game('open'),b=game('single');
  assert(a&flag.win);
  assert(a&flag.repeatBoost);
  assert(a&flag.twice);
  assert(!(a&flag.multi));
  assert(!(b&flag.win));
  const [all,repeated]=explain({id:'L102',games:[[[a,b]]],modes:['open','single'],boards:['F2409-02']},
    'sample','open','single');
  assert.equal(all.delta,1);
  assert.equal(repeated.gain,1);
  assert.equal(repeated.gainExample,'F2409-02 1');
});
test('Second attempt stops at low HP and respects Speed and Trick Room',()=>{
  const l={hp:1,volatiles:{},storedStats:{atk:100},boosts:{atk:0}};
  const r={hp:1,volatiles:{},storedStats:{def:100},speed:150,hasItem:()=>false};
  const rival={hp:1,volatiles:{},speed:149};
  const leads=[l,r],b={turn:2,p1:{active:leads},p2:{active:[rival]},field:{getPseudoWeather:()=>false}};
  assert(!takeSecond(b,leads,'careful'));
  r.hp=200;
  assert(takeSecond(b,leads,'careful'));
  assert(!takeSecond(b,leads,'speed'));
  rival.speed=151;
  assert(takeSecond(b,leads,'speed'));
  b.field.getPseudoWeather=()=>true;
  assert(!takeSecond(b,leads,'speed'));
  r.hasItem=()=>true;
  assert(takeSecond(b,leads,'speed'));
});
