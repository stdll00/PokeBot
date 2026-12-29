'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {studies,field,logSample}=require('./expert-openings.cjs');
const {loadCSV,csv,round,interval}=require('../sweep/stats.cjs');
const {compare}=require('./stack-report.cjs');

function aggregate(rows){
  const n=rows.length,wins=rows.filter(r=>+r.win).length;
  const count=(key,min=1)=>rows.filter(r=>+r[key]>=min).length;
  const copied=rows.filter(r=>+r.copy>=20);
  // Each matchup is one block, including all seeds and both seats.
  const {blocks,low,high}=interval(rows.map(r=>+r.win),rows.map(r=>r.opp));
  return {n,wins,rate:round(100*wins/n),blocks,low,high,draw:count('draw'),
    beam:count('beam'),commander:count('commander'),smash:count('smash'),psych:count('psych'),
    copy:count('copy'),ten:count('copy',10),twenty:copied.length,winTwenty:copied.filter(r=>+r.win).length,
    boom:count('explosions'),twice:count('explosions',2)};
}
function summarize(games){
  const logs=loadCSV(path.join(__dirname,'relay-field.csv')).filter(logSample);
  const results=[],diffs=[],matchups=[];
  let checked=0;
  for(const [stage,list] of Object.entries(studies)){
    const opponents=stage==='logs'?logs:field;
    assert.equal(opponents.length,stage==='logs'?100:24);
    const base=new Map();
    for(const [id,policy,series,count] of list){
      const rows=games.filter(r=>r.stage===stage&&r.id===id&&r.policy===policy);
      assert.equal(rows.length,opponents.length*count,id+' '+policy);
      for(const [i,r] of rows.entries()){
        assert.equal(+r.index,i);
        assert.equal(+r.series,series);
        assert.equal(+r.round,Math.floor(i/opponents.length));
        assert.equal(r.opp,opponents[i%opponents.length].id);
      }
      checked+=rows.length;
      results.push({stage,id,policy,...aggregate(rows)});
      if(policy==='combo')base.set(id,rows);
      else if(base.has(id))diffs.push({stage,id,control:policy,...compare(base.get(id),rows)});
      if(stage==='confirm'&&policy==='combo'){
        for(const opp of opponents){
          const subset=rows.filter(r=>r.opp===opp.id);
          const total=k=>subset.filter(r=>+r[k]).length;
          matchups.push({id,opp:opp.id,n:subset.length,win:total('win'),copy:total('copy'),
            psych:total('psych'),twenty:subset.filter(r=>+r.copy>=20).length});
        }
      }
    }
  }
  assert.equal(checked,games.length);
  return {results,diffs,matchups};
}
function report(dir,shards){
  const games=[];
  for(const [stage,list] of Object.entries(studies)){
    const raw=Array.from({length:shards},(_,i)=>loadCSV(path.join(dir,stage+'-'+i+'.csv'))).flat();
    const before=games.length;
    for(const [id,policy] of list){
      const rows=raw.filter(r=>r.id===id&&r.policy===policy).sort((a,b)=>a.index-b.index);
      for(const r of rows)games.push({stage,...r});
    }
    assert.equal(games.length-before,raw.length);
  }
  const tables=summarize(games);
  for(const [key,table] of Object.entries({games,...tables})){
    csv(table,path.join(__dirname,'expert-'+key+'.csv'));
  }
}
module.exports={summarize};
if(require.main===module)report(process.argv[2],Number(process.argv[3]??1));
