'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {scenarios}=require('./validate.cjs');
const {field}=require('./field.cjs');
const {entry,plans,design}=require('./retry.cjs');
const {flag}=require('./events.cjs');
test('Fresh rosters have four distinct species and exclude all earlier quartets irrespective of order',()=>{
  const key=b=>b.team.map(s=>s.species).sort().join('/');
  const old=new Set(['tune','check','final','hard'].flatMap(k=>field(k).map(key)));
  const boards=field('fresh');
  assert.equal(boards.length,160);
  assert.equal(new Set(boards.map(key)).size,boards.length);
  for(const b of boards){
    assert.equal(new Set(b.team.map(s=>s.species)).size,4);
    assert(!old.has(key(b)));
  }
});
test('Missing the initial policy and hitting a second time after activation are separate decisions',()=>{
  const {n,series}=design.fresh;
  const fixtures=scenarios('fresh',n,series);
  const {simulate}=entry(plans().find(p=>p.id==='U029'));
  const replay=(board,k)=>m=>{
    const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[k-1];
    return simulate(opponent,m,seed);
  };
  const retry=replay('N2412-12',2);
  assert(!(retry('open')&flag.policy));
  const a=retry('retry');
  assert(a&flag.policy);
  assert(!(a&flag.twice));
  assert.equal(a,retry('tempo'));
  const twice=replay('N2412-01',4);
  const b=twice('retry'),c=twice('tempo');
  assert(b&flag.policy);
  assert(!(b&flag.twice));
  assert(!(b&flag.win));
  assert(c&flag.multi);
  assert(c&flag.repeatBoost);
  assert(c&flag.win);
});
