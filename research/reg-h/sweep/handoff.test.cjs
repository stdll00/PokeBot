'use strict';
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadCSV}=require('./stats.cjs');
const {scenarios}=require('./validate.cjs');
const {flag}=require('./events.cjs');
const {test:seen}=require('./witness.cjs');
const lib=require('./handoff.cjs');
const check=require('./handoff-check.cjs');
const marked=(x,k)=>Math.floor(x/lib.marks[k])%2===1;
const trials=check.plans(path.join(__dirname,'handoff-confirm.csv'));
const fixtures=scenarios('tune',lib.design.tune.n,lib.design.tune.series);
function replay(id,board,rep=1){
  const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[rep-1];
  const {simulate}=check.entry(trials.find(r=>r.id===id));
  return m=>simulate(opponent,m,seed);
}
test('New pairs are absent from the earlier catalogs, including reversed leads',()=>{
  const key=r=>[r.left,r.right].sort().join('/');
  const prior=new Set(['../oddities/candidates','extensions','chains','unlisted','spread','relay','blast']
    .flatMap(name=>loadCSV(path.join(__dirname,name+'.csv')).map(key)));
  const rows=lib.list();
  assert.equal(rows.length,59);
  assert.equal(rows.filter(r=>r.band==='unlisted').length,32);
  for(const r of rows){
    assert(!prior.has(key(r)),r.id);
    prior.add(key(r));
    assert(r.peak===''||+r.peak<.05);
    if(r.band==='unlisted'){
      assert.equal(+r.both,5);
      assert.equal(+r.directions,0);
    }
  }
});
test('Fling consumes the policy with or without a stat berry',()=>{
  const game=replay('J012','T2410-05');
  const x=game('hit'),y=game('noBerry');
  assert(x&flag.policy);
  assert(y&flag.policy);
  assert(marked(x,'berryBoost'));
  assert(!marked(y,'berryBoost'));
  assert(!marked(game('plain'),'berryBoost'));
});
test('Both Psych Up and Costar copied the activated ally',()=>{
  const game=replay('J008','T2410-17');
  const x=game('psych');
  assert(seen(x,'psych')&&seen(x,'costar'));
  assert(marked(x,'dualCopy'));
  assert(!marked(game('hit'),'dualCopy'));
  assert(!marked(game('scrappy'),'dualCopy'));
});
test('An unboosted Explosion does not receive credit for the ally trigger',()=>{
  const game=replay('J001','T2410-05');
  const x=game('blast'),y=game('solo');
  assert(x&flag.boom);
  assert(x&flag.policy);
  assert(marked(x,'policyBoom'));
  assert(!marked(y,'policyBoom'));
  assert(!(y&flag.policy));
});
test('Wins shared with the control are not counted as gains after a double copy',()=>{
  const {matched}=require('./handoff-report.cjs');
  const d={id:'example',modes:['psych','hit'],boards:['board'],games:[[
    [lib.marks.dualCopy+1,1],[lib.marks.dualCopy,1],[1,0]
  ]]};
  const stats=matched(d,'psych','hit');
  const both=stats.find(r=>r.event==='dualCopy');
  assert.equal(both.win,1);
  assert.equal(both.gain,0);
  assert.equal(both.lossExample,'board 2');
  assert.equal(stats.find(r=>r.event==='all').gain,1);
});

test('The second confirmation pool has 400 unseen quartets from five months',()=>{
  const {field}=require('./field.cjs');
  const key=b=>b.team.map(s=>s.species).sort().join('/');
  const earlier=new Set(['tune','check','hard','final','fresh'].flatMap(k=>field(k).map(key)));
  const rows=field('wide');
  assert.equal(rows.length,400);
  const monthly=Object.groupBy(rows,r=>r.month);
  assert.deepEqual(Object.values(monthly).map(v=>v.length),[80,80,80,80,80]);
  for(const b of rows){
    assert(!earlier.has(key(b)),b.id);
    earlier.add(key(b));
  }
});
test('Conditional Explosion checks present typing, possible tera and Wide Guard',()=>{
  const {opening}=require('./wide.cjs');
  const foe={types:['Fire'],teraType:'Grass',hasAbility:()=>false,moveSlots:[]};
  assert.equal(opening([foe,foe]),'blast');
  for(const flag of [{types:['Rock']},{teraType:'Steel'},{types:['Ghost']},{teraType:'Ghost'},
    {hasAbility:a=>a==='damp'},{moveSlots:[{id:'wideguard'}]}]){
    assert.equal(opening([foe,{...foe,...flag}]),'hit');
  }
});

test('The W2409-12 Speed Boost relay gains a win against both controls',()=>{
  const wide=require('./wide.cjs');
  const {n,series}=wide.design.wide;
  const {opponent,seed}=scenarios('wide',n,series).find(s=>s.board.id==='W2409-12').sample[1];
  const {simulate}=wide.entry(wide.plans().find(r=>r.id==='J040'));
  const x=simulate(opponent,'hit',seed);
  assert(x&flag.win);
  assert(marked(x,'berryBoost')&&seen(x,'costar')&&seen(x,'copyKO'));
  for(const m of ['plain','standard'])assert(!(simulate(opponent,m,seed)&flag.win));
});
