'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {game,roster,core}=require('./bench.cjs');
const saved=require('./imprison-state.json');
test('the expert AI keeps searching when a copied battle rejects a reply under Imprison',()=>{
  const teams=saved.teams.map(id=>roster.find(t=>t.id===id));
  const b=core.Battle.fromJSON(saved.state);
  try{
    const choice=game.decide(b,saved.side,teams,'expert');
    assert.ok(game.choices(b.sides[saved.side]).some(p=>game.order(p)===game.order(choice)));
  }finally{b.destroy();}
});
test('search options default to the site settings and still return legal choices',()=>{
  const teams=[roster.find(t=>t.id==='rain'),roster.find(t=>t.id==='sun')];
  for(const options of [{},{depth:2},{extra:2},{seeds:2}]){
    const arena=require('../../../docs/game.js')(core,options),b=arena.start(teams,[5,6,7,8]);
    try{
      for(let turn=0;turn<3&&!b.ended;turn++)arena.resolve(b,[0,1].map(i=>arena.decide(b,i,teams,'expert')));
      assert.ok(b.turn>=3||b.ended,JSON.stringify(options));
    }finally{b.destroy();}
  }
});
