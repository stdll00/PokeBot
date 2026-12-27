'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {months,readData}=require('./pvp.cjs');
const {csv}=require('../sweep/stats.cjs');
const {pct}=require('./pvp-report.cjs');

function measure(rows,level){
  const people=level==='human';
  const record={level,sides:0,visible:0,same:0,complete:0,sameBoth:0,sameBothTera:0};
  const categories=['switch','protect','fakeout','followme','ragepowder','trickroom','tailwind','wideguard','helpinghand','tera'];
  for(const k of categories)record[k]=0;
  for(const row of rows){
    for(const [i,actual] of row.human.entries()){
      record.sides++;
      const obs=people?actual:row[level].observed[i];
      const decision=people?actual:row[level].choices[i];
      for(const k of categories){
        if(k==='tera'?obs.tera!==-1:obs.moves.includes(k))record[k]++;
      }
      let correct=0;
      for(const [j,action] of actual.moves.entries()){
        if(!action)continue;
        record.visible++;
        if(action===decision.moves[j]){
          correct++;
          record.same++;
        }
      }
      if(actual.moves.every(Boolean)){
        record.complete++;
        if(correct===2){
          record.sameBoth++;
          if(actual.tera===decision.tera)record.sameBothTera++;
        }
      }
    }
  }
  for(const k of categories)record[k+'Pct']=pct(record[k],record.sides);
  record.samePct=pct(record.same,record.visible);
  record.bothPct=pct(record.sameBoth,record.complete);
  record.bothTeraPct=pct(record.sameBothTera,record.complete);
  if(people)for(const k of ['same','sameBoth','sameBothTera','samePct','bothPct','bothTeraPct'])record[k]='';
  return record;
}
function report(dir,count){
  const data=readData(dir);
  const sample=months.flatMap(m=>data.filter(r=>r.month===m).slice(0,400));
  const results=Array.from({length:count},(_,i)=>
    JSON.parse(fs.readFileSync(path.join(dir,'actions-'+i+'.json')))).flat().sort((a,b)=>a.n-b.n);
  assert.equal(results.length,2000);
  for(const [n,row] of results.entries()){
    assert.equal(row.n,n);
    assert.equal(row.month,sample[n].month);
    assert.deepEqual(row.human,sample[n].observed);
    assert.equal(!!row.normal,!!row.expert);
  }
  const usable=results.filter(r=>r.normal);
  const rows=[];
  for(const subset of ['all','rated',...months]){
    const selected=usable.filter(r=>subset==='all'||r.month===subset||subset==='rated'&&sample[r.n].rated);
    for(const level of ['human','normal','expert']){
      rows.push({subset,...measure(selected,level)});
    }
  }
  csv(rows,path.join(__dirname,'pvp-actions.csv'));
  console.table(rows.slice(0,6).map(({subset,level,sides,samePct,bothPct,bothTeraPct,switchPct,protectPct,teraPct})=>
    ({subset,level,sides,samePct,bothPct,bothTeraPct,switchPct,protectPct,teraPct})));
}
module.exports={measure};
if(require.main===module)report(process.argv[2],Number(process.argv[3]??1));
