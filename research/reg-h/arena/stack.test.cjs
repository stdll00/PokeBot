'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {game,roster}=require('./bench.cjs');
const {seeds}=require('../sweep/play.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const {build,candidates,modesFor}=require('./stack.cjs');
const {phases,aggregate,compare}=require('./stack-report.cjs');
const read=name=>loadCSV(__dirname+'/stack-'+name+'.csv');

test('all candidates validate and the live presets use the exact tested sets and opening',()=>{
  for(const id of candidates())assert.ok(build(id).packed);
  for(const [i,key] of ['turtle','sushi-endure','curse','curse-endure','soul','turtle'].entries()){
    const preset=roster.find(t=>t.id==='SB0'+(i+1));
    const result=build('S-duck-'+key,i===5?'cloak':'full');
    assert.equal(result.packed,preset.packed);
    assert.deepEqual(result.stack,structuredClone(preset.stack));
  }
});

test('AI proposes Simple Beam into the incoming Dondozo, then Costar after poison',()=>{
  const expected={SB01:[4,0,4,0,4],SB02:[4,4,4,4,4],SB04:[6,6,4,4,2],SB05:[2,2,4,2,2],SB06:[4,0,4,0,4]};
  for(const [id,ranks] of Object.entries(expected)){
    const sushi=['SB02','SB04'].includes(id);
    const teams=[id,'swift'].map(id=>roster.find(t=>t.id===id));
    const b=game.start(teams,seeds(72,22,1)[0]);
    try{
      for(let n=0;n<(sushi?4:2);n++){
        const orders=teams.map((_,i)=>game.decide(b,i,teams,i?'expert':'normal'));
        if(sushi&&n===0)assert.equal(game.order(orders[0]),'move protect, move endure');
        if(sushi&&n===1)assert.equal(game.order(orders[0]),'move simplebeam -2, switch 3');
        game.resolve(b,orders);
        if(sushi&&n===0)assert.equal(b.p1.active[1].status,'tox');
        if(sushi&&n===1)assert.equal(b.p1.active[1].ability,'simple');
      }
      const [bird,ace]=b.p1.active;
      assert.equal(bird.species.id,'flamigo');
      assert.deepEqual(['atk','def','spa','spd','spe'].map(k=>bird.boosts[k]),ranks);
      assert.deepEqual(bird.boosts,ace.boosts);
      if(sushi)assert.ok(b.p1.pokemon.find(p=>p.species.id==='tatsugiri').fainted);
    }finally{b.destroy();}
  }
});

test('all paired comparisons and actual copied ranks agree with per-game counts',()=>{
  const games=read('games'),results=read('results'),diffs=read('diffs');
  const opponents=read('field');
  assert.equal(opponents.length,550);
  assert.equal(new Set(opponents.map(r=>[r.lead,r.mate,r.c,r.d].sort().join('/'))).size,550);
  let total=0;
  for(const [phase,ids] of Object.entries(phases)){
    const n={screen:50,check:200,fresh:300,expert:24}[phase];
    const field=phase==='expert'?roster.filter(r=>!r.trigger):opponents.filter(r=>r.phase===phase);
    assert.equal(field.length,n);
    for(const id of ids){
      let full;
      for(const mode of modesFor(id,phase)){
        const rows=games.filter(g=>g.phase===phase&&g.id===id&&g.mode===mode);
        assert.equal(rows.length,n);
        assert.equal(new Set(rows.map(g=>g.opp)).size,n);
        total+=n;
        for(const row of rows){
          assert.equal(field[+row.index].id,row.opp);
          const value=row.spread==='-'?0:row.spread.split('/').reduce((s,v)=>s+Math.max(0,+v),0);
          assert.equal(value,+row.copy);
          if(mode==='scrappy')assert.equal(value,0);
          if(mode==='noBeam')assert.equal(+row.beam,0);
        }
        const summary=results.find(g=>g.phase===phase&&g.id===id&&g.mode===mode);
        for(const [k,v] of Object.entries(aggregate(rows)))assert.equal(+summary[k],v);
        if(mode==='full')full=rows;
        else{
          const diff=diffs.find(g=>g.phase===phase&&g.id===id&&g.control===mode);
          for(const [k,v] of Object.entries(compare(full,rows)))assert.equal(+diff[k],v);
        }
      }
    }
  }
  assert.equal(games.length,total);
});
