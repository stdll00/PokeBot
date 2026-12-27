'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {loadCSV,csv,round,interval}=require('../sweep/stats.cjs');
const {history,snapshots,snapshot}=require('../sweep/history.cjs');
const {readData,normalize}=require('./pvp.cjs');
const {build,candidates,modesFor}=require('./stack.cjs');
const {roster,core}=require('./bench.cjs');
const checks=['S-duck-turtle','S-duck-soul','S-duck-curse','S-duck-curse-endure','S-duck-sushi-endure','S-pig-tree'];
const experts=['S-duck-turtle','S-duck-soul','S-duck-curse-endure','S-duck-sushi-endure','S-duck-curse'];
const phases={screen:candidates(),check:checks,expert:experts,fresh:['S-duck-turtle','S-duck-sushi-endure']};
const write=(name,table)=>csv(table,path.join(__dirname,'stack-'+name+'.csv'));
function aggregate(rows){
  const n=rows.length;
  const count=key=>rows.filter(r=>+r[key]).length;
  const wins=count('win');
  const threshold=k=>rows.filter(r=>+r.copy>=k);
  return {n,wins,rate:round(100*wins/n),draw:count('draw'),beam:count('beam'),
    commander:count('commander'),copy:count('copy'),simpleCopy:count('boostedCopy'),
    ten:threshold(10).length,twenty:threshold(20).length,
    winTen:threshold(10).filter(r=>+r.win).length,winTwenty:threshold(20).filter(r=>+r.win).length};
}
function compare(rows,control){
  assert.equal(rows.length,control.length);
  const d=rows.map((r,i)=>{
    assert.equal(r.opp,control[i].opp);
    return r.win-control[i].win;
  });
  const gain=d.filter(v=>v>0).length,loss=d.filter(v=>v<0).length;
  return {gain,loss,pp:round((gain-loss)*100/d.length),...interval(d,rows.map(r=>r.opp))};
}
function usage(dir,ids,make){
  const sheets=readData(dir).flatMap(r=>r.species);
  const months=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const seen=new Map();
  for(const id of ids){
    const {team,ace}=make(id);
    const helper=team[0].species,key=helper+'/'+ace;
    if(seen.has(key))continue;
    const both=sheets.filter(row=>row.includes(helper)&&row.includes(ace));
    seen.set(key,{...history(helper,ace,months),together:both.length,
      withFlamigo:both.filter(row=>row.includes('Flamigo')).length});
  }
  return [...seen.values()];
}
function report(dir,count){
  const opponents=JSON.parse(fs.readFileSync(path.join(dir,'stack-field.json')));
  const fieldRows=opponents.map(({phase,id,packed})=>{
    const [lead,mate,c,d]=core.Teams.unpack(packed).map(p=>normalize(p.species));
    return {phase,id,lead,mate,c,d};
  });
  assert.equal(new Set(fieldRows.map(r=>[r.lead,r.mate,r.c,r.d].sort().join('/'))).size,550);
  write('field',fieldRows);
  const metrics=['beam','commander','copy','spread','copyTurn','boostedCopy'];
  const {summary,details,diffs}=collect(dir,count,opponents,{phases,modesFor,aggregate,metrics,prefix:'stack'});
  write('results',summary);
  write('games',details);
  write('diffs',diffs);
  write('usage',usage(dir,phases.screen,build));
}
function collect(dir,count,opponents,{phases,modesFor,aggregate,metrics,prefix,pool=p=>p}){
  const summary=[],details=[],diffs=[];
  for(const [phase,ids] of Object.entries(phases)){
    const field=phase==='expert'?roster.filter(t=>!t.trigger):opponents.filter(t=>t.phase===pool(phase));
    const rows=Array.from({length:count},(_,i)=>loadCSV(path.join(dir,prefix+'-'+phase+'-'+i+'.csv'))).flat();
    const before=details.length;
    for(const id of ids){
      const modes=modesFor(id,phase);
      let full;
      for(const mode of modes){
        const group=rows.filter(r=>r.id===id&&r.mode===mode).sort((a,b)=>a.index-b.index);
        assert.equal(group.length,field.length);
        for(const [i,r] of group.entries()){
          assert.equal(r.opp,field[i].id);
          assert.equal(+r.index,i);
          const row={phase,id,mode,opp:r.opp,index:i,win:r.win,draw:r.draw};
          for(const key of metrics)row[key]=r[key];
          details.push(row);
        }
        summary.push({phase,id,mode,...aggregate(group)});
        if(mode==='full')full=group;
        else diffs.push({phase,id,control:mode,...compare(full,group)});
      }
    }
    assert.equal(details.length-before,rows.length);
  }
  return {summary,details,diffs};
}
module.exports={aggregate,compare,phases,collect,usage};
if(require.main===module)report(process.argv[2],Number(process.argv[3]??1));
