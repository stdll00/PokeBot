'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {fixtures,results,settings,teams,finalists,match}=require('./league.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const read=name=>loadCSV(__dirname+'/'+name+'.csv');

test('league records cover each pairing, with seats exchanged and the same policy on both sides',()=>{
  const regular=read('league-games');
  assert.equal(teams.length,24);
  assert.equal(new Set(finalists().map(t=>t.id)).size,6);
  for(const phase of ['league','pool','elite']){
    const rows=phase==='elite'?read('elite-games'):regular.filter(r=>r.phase===phase);
    const expected=fixtures(phase);
    const summary=read(phase==='elite'?'elite-results':'league-results');
    assert.equal(rows.length,{league:276,pool:4800,elite:15}[phase]);
    assert.equal(rows.length,expected.length);
    assert.equal(settings[phase].n%2,0);
    for(const [i,{a,b,games}] of rows.entries()){
      assert.equal(expected[i].a.id,a);
      assert.equal(expected[i].b.id,b);
      assert.equal(games.length,settings[phase].n);
      assert.match(games,/^[ABD]+$/);
    }
    for(const row of summary){
      for(const [key,value] of Object.entries(results(rows,row.id)))assert.equal(+row[key],value);
    }
  }
});
test('research reference and ordinary teams play the same field, with the same game counts',()=>{
  const ref=read('league-reference'),pool=read('league-games').filter(r=>r.phase==='pool');
  assert.equal(ref.length,200);
  assert.equal(new Set(ref.map(r=>r.b)).size,200);
  assert.equal(read('league-diffs').length,48);
  for(const t of teams){
    const rows=pool.filter(r=>r.a===t.id);
    assert.deepEqual(rows.map(r=>r.b),ref.map(r=>r.b));
    assert.deepEqual(rows.map(r=>r.games.length),ref.map(r=>r.games.length));
    const diff=read('league-diffs').find(r=>r.team==='K001F'&&r.ref===t.id);
    const wins=results(ref,'K001F').poolWin-results(rows,t.id).poolWin;
    assert.equal(+diff.pp,wins/4);
  }
});
test('reproduce both seats of a complete rain matchup',()=>{
  const pair=fixtures('league').find(({a,b})=>a.id==='rain'&&b.id==='swift');
  const record=read('league-games').find(r=>r.a==='rain'&&r.b==='swift');
  assert.deepEqual(match('league',pair),record);
});
