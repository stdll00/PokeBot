// Preliminary selection. Only read the development set; the two holdouts
// have their own runners and are scored with an already selected policy.

const path=require('node:path');
const {read,summary,loadCSV,csv}=require('./stats.cjs');
const {profiles}=require('./compare.cjs');
const {special}=require('./special.cjs');
const {evaluate}=require('./scoring.cjs');
const loadouts=require('./loadouts.cjs');
const tune=require('./tune.cjs');
const spread=require('./spread.cjs');
function candidates() {
  return loadouts.specs().concat(spread.list().map(r=>({...r,family:'gift',
    reference:'',parent:'',variant:r.left==='Florges'?'petalblizzard':'earthquake'})));
}
function setup(r) {
  if (r.id.startsWith('D')) {
    const p=spread.team(r);
    return {p,series:8,modes:p.modes,allowed:p.modes.filter(m=>m==='core'||m==='once'),simulate:spread.simulate};
  }
  if (r.id.startsWith('L')) {
    const p=loadouts.config(r);
    return {p,series:5,modes:tune.modes,allowed:['open','select'],simulate:tune.simulate};
  }
  throw Error('Unknown case '+r.id);
}
function tag(row) {
  const {id,parent,family,left,right,bench,variant,band,peak,reference}=row;
  return {id,parent,family,left,right,bench,variant,band,peak,reference};
}
function checked(dir,id,boards,modes,n,series) {
  const d=read(dir,id);
  if (d.series!==series || d.n!==n || d.boards.join()!==boards.join() || d.modes.join()!==modes.join()) {
    throw Error('Mismatched data '+id);
  }
  return d;
}
function detail(d,m) {
  const r=summary(d,m);
  return {...r,...profiles(d,m),...special(d,m),...evaluate(d,r)};
}
function metrics(d,sel,all,intervals=false) {
  const r=all.find(x=>x.mode===sel);
  const v=summary(d,sel,'standard',intervals?d.boards:undefined);
  const w=intervals?summary(d,sel,'plain',d.boards):r;
  const alt=evaluate(d,v);
  return {
    selected:sel,n:r.n,plain:r.plain,standard:v.plain,win:r.win,rate:r.rate,
    liftPP:r.liftPP,altPP:v.liftPP,minPP:Math.min(r.liftPP,v.liftPP),gain:r.gain,loss:r.loss,
    altGain:v.gain,altLoss:v.loss,up:r.up,down:r.down,altUp:v.up,altDown:v.down,
    ...(intervals?{blocks:w.blocks,low:w.low,high:w.high,altLow:v.low,altHigh:v.high}:{}),
    points:r.points,focus:r.focus,minFocus:Math.min(r.focus,alt.focus),bonus:r.bonus,
    engaged:r.engaged,convert:r.convert,layered:r.layered,winLayered:r.winLayered,
    twice:r.twice,winTwice:r.winTwice,multi:r.multi,boom:r.boom,double:r.double,song:r.song,
    winConvert:r.winConvert,activeGain:r.activeGain,altActiveGain:alt.activeGain,
    noGift:all.find(x=>x.mode==='noGift')?.win??'',other:r.other,
  };
}
function assess(row,d,allowed) {
  const all=d.modes.map(m=>({...tag(row),...detail(d,m)}));
  const eligible=allowed.map(m=>all.find(x=>x.mode===m));
  eligible.sort((a,b)=>b.win-a.win || b.points-a.points);
  const chosen=eligible[0];
  const primary={...tag(row),...metrics(d,chosen.mode,all),normalPP:chosen.standardGain*100/(chosen.n/2),
    awarePP:chosen.awareGain*100/(chosen.n/2)};
  for (const k of ['normalPP','awarePP']) primary[k]=+primary[k].toFixed(2);
  return {all,primary};
}
function report(root,rows=candidates()) {
  const boards=loadCSV(__dirname+'/field.csv').filter(r=>r.phase==='tune').map(r=>r.id);
  const result=[],modes=[];
  for(const row of rows) {
    const info=setup(row);
    const dir=path.join(root,row.id.startsWith('D')?'spread':'tune');
    const d=checked(dir,row.id,boards,info.modes,2,info.series);
    const a=assess(row,d,info.allowed);
    modes.push(...a.all);
    result.push(a.primary);
  }
  result.sort((a,b)=>b.minFocus-a.minFocus || b.minPP-a.minPP || a.id.localeCompare(b.id));
  return {result,modes};
}
module.exports={candidates,setup,checked,detail,metrics,tag,assess,report};
if(require.main===module) {
  const [root,file,ids]=process.argv.slice(2);
  const {result,modes}=report(root,candidates().filter(r=>!ids||ids.split(',').includes(r.id)));
  console.error(result.length,'plans',modes.reduce((s,r)=>s+r.n,0),'games',
    modes.reduce((s,r)=>s+r.other,0),'unresolved');
  csv(result,file&&file+'.csv');
  if(file) csv(modes,file+'-modes.csv');
}
