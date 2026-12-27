'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {core}=require('./bench.cjs');
const {normalize}=require('./pvp.cjs');
const {csv,round,loadCSV}=require('../sweep/stats.cjs');
const {build,presets}=require('./relay.cjs');
const {paste}=require('../sweep/catalog.cjs');
const {phases,modesFor,pool}=require('./relay-play.cjs');
const {collect,usage,compare}=require('./stack-report.cjs');
const metrics=['copy','spread','copyTurn','psych','repeat','pass','spray','herb','steal'];
const write=(name,table)=>csv(table,path.join(__dirname,'relay-'+name+'.csv'));

function aggregate(rows){
  const n=rows.length;
  const count=key=>rows.filter(r=>+r[key]).length;
  const wins=count('win');
  const ten=rows.filter(r=>+r.copy>=10);
  return {n,wins,rate:round(100*wins/n),draw:count('draw'),copy:count('copy'),psych:count('psych'),
    ten:ten.length,winTen:ten.filter(r=>+r.win).length,repeat:count('repeat'),pass:count('pass'),
    spray:count('spray'),herb:count('herb'),steal:count('steal'),
    doubleSteal:rows.filter(r=>+r.herb&&+r.steal).length};
}
function benchmarks(rows,stack){
  const out=[];
  for(const [name,id,mode] of [['RL02','sage-turtle','full'],['RL11','ring-turtle','solo']]){
    const filter=phase=>rows.filter(r=>r.id===id&&r.mode===mode&&r.phase===phase);
    for(const [ref,key,variant] of [['SB02','S-duck-sushi-endure','full'],['SB06','S-duck-turtle','cloak']]){
      const control=stack.filter(r=>r.phase==='fresh'&&r.id===key&&r.mode===variant);
      out.push({phase:'fresh',name,ref,...compare(filter('fresh'),control)});
    }
    const control=rows.filter(r=>r.phase==='holdout'&&r.id===id&&r.mode==='plain');
    out.push({phase:'holdout',name,ref:'plain',...compare(filter('holdout'),control)});
  }
  return out;
}
function report(dir,count){
  const opponents=JSON.parse(fs.readFileSync(path.join(dir,'stack-field.json')));
  const extra=JSON.parse(fs.readFileSync(path.join(dir,'relay-field.json')));
  opponents.push(...extra);
  write('field',extra.map(({phase,id,packed})=>{
    const [lead,mate,c,d]=core.Teams.unpack(packed).map(p=>normalize(p.species));
    return {phase,id,lead,mate,c,d};
  }));
  const {summary,details,diffs}=collect(dir,count,opponents,{phases,modesFor,aggregate,metrics,pool,prefix:'relay'});
  write('results',summary);
  write('games',details);
  write('diffs',diffs);
  write('benchmarks',benchmarks(details,loadCSV(path.join(__dirname,'stack-games.csv'))));
  write('usage',usage(dir,[...phases.screen,...phases.mirror],build));
  for(const id of ['RL02','RL03','RL10','RL11']){
    const [key,,,mode]=presets[id];
    fs.writeFileSync(path.join(__dirname,'relay-'+id+'.txt'),paste(build(key,mode).team)+'\n');
  }
}
module.exports={aggregate,benchmarks};
if(require.main===module)report(process.argv[2],Number(process.argv[3]??1));
