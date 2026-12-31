'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {pair,teamsFor,summarize,load}=require('./versus.cjs');
test('the pairs cover every ordered pair of the 24 opponent teams once',()=>{
  const {opponents}=load();
  const seen=new Set();
  for(let i=0;i<552;i++){
    const [a,b]=teamsFor(i,opponents);
    assert.notEqual(a.id,b.id);
    seen.add(a.id+'-'+b.id);
  }
  assert.equal(seen.size,552);
});
test('an AI against itself scores exactly one game of each pair',()=>{
  const {current}=load();
  for(let i=0;i<4;i++)assert.equal(pair(i,'normal',[current,current]),1);
});
test('the summary flags only a clearly weaker AI',()=>{
  const times={ms:{current:[],baseline:[]},crashes:{current:0,baseline:0}};
  assert.equal(summarize([1,1,1,1],times).clearlyWorse,false);
  assert.equal(summarize(Array(40).fill(0),times).clearlyWorse,true);
  assert.equal(summarize([0,2,1,1],times).rate,'50.0%');
});
