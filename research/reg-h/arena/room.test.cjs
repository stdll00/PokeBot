'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {game,roster,core}=require('./bench.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const team=id=>roster.find(t=>t.id===id);
const battle=(t,teams)=>{
  const b=game.start(teams,[426,8,991,3]);
  t.after(()=>b.destroy());
  return b;
};

test('the Trick Room preset sets it on turn one and leaves the attack to the search',t=>{
  const id='TR01';
  for(const foe of ['swift','fake','double']){
    const teams=[team(id),team(foe)],b=battle(t,teams);
    const [setter,partner]=game.decide(b,0,teams,'combo');
    assert.equal(setter.cmd,'move trickroom',id+' '+foe);
    assert.ok(partner.id||partner.swap,id+' '+foe);
    // Only the opening is fixed. The second turn is the ordinary expert's.
    game.resolve(b,[[setter,partner],game.decide(b,1,teams,'expert')]);
    while(b.requestState==='switch')game.resolve(b,[0,1].map(i=>game.decide(b,i,teams)));
    if(!b.ended)assert.equal(game.order(game.decide(b,0,teams,'combo')),game.order(game.decide(b,0,teams,'expert')));
  }
});

test('a changed lead drops the Trick Room opening',t=>{
  const teams=[{...team('TR01'),order:'3412'},team('swift')],b=battle(t,teams);
  assert.equal(game.order(game.decide(b,0,teams,'combo')),game.order(game.decide(b,0,teams,'expert')));
});

test('the simulator already inverts speed under Trick Room',t=>{
  // The note in ROOM.md on the expert AI's evaluation rests on this.
  const teams=[team('TR01'),team('swift')],b=battle(t,teams);
  const slow=()=>b.p1.active[0].speed,fast=()=>b.p2.active[0].speed;
  assert.ok(slow()<fast());
  assert.ok(b.choose('p1','move trickroom, move protect')&&b.choose('p2','move weatherball 2, move aquajet 2'));
  assert.ok(b.field.getPseudoWeather('trickroom'));
  assert.ok(slow()>fast());
});

test('the reported wins and matched differences reproduce from individual games',()=>{
  const games=loadCSV(path.join(__dirname,'room-games.csv')),results=loadCSV(path.join(__dirname,'room-results.csv'));
  const of=(stage,arm)=>games.filter(g=>g.stage===stage&&g.arm===arm);
  const wins=list=>list.reduce((n,g)=>n+Number(g.win),0);
  for(const r of results.filter(r=>['check','final','fixed','answer'].includes(r.stage))){
    const list=of(r.stage,r.arm);
    assert.equal(list.length,+r.n,r.stage+' '+r.arm);
    assert.equal(wins(list),+r.win,r.stage+' '+r.arm);
  }
  assert.equal(wins(of('final','TR01/T1')),288);
  assert.equal(wins(of('final','TR01/expert')),203);
  // Every arm of the last stage met the same 400 opponents from the same seat.
  const key=g=>[g.index,g.opp,g.side].join();
  const expected=of('final','TR01/T1').map(key);
  assert.equal(new Set(of('final','TR01/T1').map(g=>g.opp)).size,400);
  for(const arm of new Set(games.filter(g=>g.stage==='final').map(g=>g.arm)))assert.deepEqual(of('final',arm).map(key),expected,arm);
  for(const d of loadCSV(path.join(__dirname,'room-diffs.csv')).filter(d=>d.stage==='final')){
    const points=100*(wins(of('final',d.plan))-wins(of('final',d.control)))/400;
    assert.equal(Math.round(points*100)/100,+d.points,d.plan+' '+d.control);
  }
});
