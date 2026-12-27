'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {roster}=require('./bench.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const {compare}=require('./stack-report.cjs');
const {aggregate,benchmarks}=require('./relay-report.cjs');
const {phases,modesFor,pool}=require('./relay-play.cjs');
const {build}=require('./relay.cjs');
const read=name=>loadCSV(__dirname+'/relay-'+name+'.csv');

test('all relay wins and paired differences reproduce from legal teams and individual games',()=>{
  const games=read('games'),results=read('results'),diffs=read('diffs'),usage=read('usage');
  const opponents=loadCSV(__dirname+'/stack-field.csv').concat(read('field'));
  assert.equal(new Set(opponents.map(r=>[r.lead,r.mate,r.c,r.d].sort().join('/'))).size,1050);
  const expected=benchmarks(games,loadCSV(__dirname+'/stack-games.csv'));
  assert.deepEqual(read('benchmarks'),expected.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,String(v)]))));
  let n=0,groups=0,pairs=0;
  for(const [phase,ids] of Object.entries(phases)){
    const field=phase==='expert'?roster.filter(r=>!r.trigger):opponents.filter(r=>r.phase===pool(phase));
    assert.equal(field.length,{screen:50,mirror:50,check:200,fresh:300,expert:24,holdout:500}[phase]);
    for(const id of ids){
      let full;
      for(const mode of modesFor(id,phase)){
        const plan=build(id,mode);
        assert.ok(usage.some(r=>r.left===plan.team[0].species&&r.right===plan.ace));
        const rows=games.filter(g=>g.phase===phase&&g.id===id&&g.mode===mode);
        assert.equal(rows.length,field.length);
        n+=rows.length;
        for(const [i,r] of rows.entries()){
          assert.equal(+r.index,i);
          assert.equal(r.opp,field[i].id);
          const ranks=r.spread==='-'?0:r.spread.split('/').reduce((s,v)=>s+Math.max(0,+v),0);
          assert.equal(+r.copy,ranks);
          if(mode==='scrappy')assert.equal(ranks,0);
          if(!plan.relay?.support||plan.trigger!=='psychup')assert.equal(+r.psych,0);
          if(plan.team[0].ability!=='Symbiosis')assert.equal(+r.pass,0);
        }
        const result=results[groups++];
        assert.deepEqual([result.phase,result.id,result.mode],[phase,id,mode]);
        for(const [k,v] of Object.entries(aggregate(rows)))assert.equal(+result[k],v);
        if(mode==='full')full=rows;
        else{
          const diff=diffs[pairs++];
          assert.deepEqual([diff.phase,diff.id,diff.control],[phase,id,mode]);
          for(const [k,v] of Object.entries(compare(full,rows)))assert.equal(+diff[k],v);
        }
      }
    }
  }
  assert.equal(games.length,n);
  assert.equal(results.length,groups);
  assert.equal(diffs.length,pairs);
});
