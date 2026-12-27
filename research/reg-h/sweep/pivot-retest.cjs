'use strict';
// After selecting the new reserves, separate the Focus Sash and finisher
// on a new pool that excludes every quartet used in the SV sweep.
const {snapshots}=require('./history.cjs');
const {field,generate,board}=require('./field.cjs');
const {csv,loadCSV}=require('./stats.cjs');
const {seeds,play}=require('./play.cjs');
const {witness}=require('./witness.cjs');
const {guide}=require('./pivot.cjs');
const {counter}=require('./counter.cjs');
const {run}=require('./validate.cjs');
const {checked}=require('./lab.cjs');
const {observed,pair}=require('./assay.cjs');
const {entry,rows,variant}=require('./pivot-bench.cjs');
const {slices}=require('./trial-report.cjs');
const series=32,id='K001',modes=['plain','standard','pivot','scrappy','original','fish','sash'];
function pool(dir){
  const used=['tune','check','final','hard','fresh','wide'].flatMap(k=>field(k).map(b=>b.team.map(p=>p.species)));
  return generate(dir,snapshots.map(([m])=>['pivot',m,40]),used,[3701,240,11,217]);
}
function prepare(){
  const row=rows('fresh').find(r=>r.id===id);
  if(row.selected!=='sashFish')throw Error('Unexpected reserves');
  const {p,variants}=entry(row);
  for(const arm of ['fish','sash'])variants.set(arm,variant(p,arm));
  const boards=loadCSV(__dirname+'/pivot-field.csv').map(board);
  const fixtures=boards.map((b,i)=>({board:b,sample:seeds(series,i,2).map((seed,k)=>({
    seed,opponent:{...b,aware:!!k,escape:k?3:2},
  }))}));
  function simulate(opp,arm,seed,trace=false){
    const plan=variants.get(arm);
    return witness(play(plan,opp,arm,seed,{trace,blue:guide,red:counter}),plan);
  }
  return {boards,fixtures,simulate};
}
module.exports={pool,prepare};
if(require.main===module){
  const [cmd,dir,arg,k]=process.argv.slice(2);
  if(cmd==='pool')csv(pool(dir),arg);
  else{
    const {boards,fixtures,simulate}=prepare();
    if(cmd==='run'){
      console.log(run({dir,id,fixtures,series,modes,simulate,resume:process.env.RESUME==='1'}),'games');
    }else if(cmd==='replay'){
      const f=fixtures.find(f=>f.board.id===dir).sample[k-1];
      console.log(simulate(f.opponent,arg,f.seed,true));
    }else if(cmd==='report'){
      const d=checked(dir,id,boards.map(b=>b.id),modes,2,series);
      csv(modes.map(m=>({id,...observed(d,m)})),arg+'.csv');
      csv(modes.filter(m=>m!=='pivot').map(m=>({id,...pair(d,['pivot',m],true)})),arg+'-pairs.csv');
      csv(slices(d,'pivot',boards,'pivot'),arg+'-splits.csv');
    }else throw Error('Unknown phase '+cmd);
  }
}
