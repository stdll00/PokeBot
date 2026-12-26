'use strict';
const path=require('node:path');
const {list,entry}=require('./trial.cjs');
const {settings}=require('./tune.cjs');
const {checked,tag,metrics}=require('./lab.cjs');
const {field}=require('./field.cjs');
const {csv,summary,round}=require('./stats.cjs');
const {special}=require('./special.cjs');
const {evaluate}=require('./scoring.cjs');
const {pair}=require('./assay.cjs');

function contrasts(d,m) {
  const out=[[m,'plain'],[m,'standard']];
  const has=k=>d.modes.includes(k);
  if(has('noGift')) {
    out.push([m,'noGift'],[m,'unlocked'],['unlocked','noGift']);
    if(has('core')&&has('once'))out.push(['core','once']);
  }
  if(has('scrappy'))out.push([m,'scrappy'],['early',m]);
  if(has('open')&&m!=='open')out.push([m,'open']);
  if(has('repeat'))out.push(['repeat','open']);
  if(has('single'))out.push(['open','single']);
  return out;
}
function split(d,m,ref,filter) {
  const i=d.modes.indexOf(m),j=d.modes.indexOf(ref);
  let n=0,win=0,base=0,gain=0,loss=0;
  for(const [b,games] of d.games.entries())for(const [k,row] of games.entries()){
    if(!filter(b,k))continue;
    const a=row[i]&1,c=row[j]&1;
    n++;win+=a;base+=c;gain+=a>c;loss+=c>a;
  }
  if(!n)throw Error('Empty split '+d.id);
  return {n,win,base,gain,loss,pp:round(100*(win-base)/n)};
}
function slices(d,m,boards,phase) {
  const groups=phase==='hard'?{hard:()=>true}:{
    normal:(_,k)=>k%2===0,aware:(_,k)=>k%2===1,
    ...Object.fromEntries([...new Set(boards.map(b=>b.month))].map(month=>['m'+month,b=>boards[b].month===month])),
  };
  const pieces=[];
  for(const [group,filter] of Object.entries(groups)) {
    const a=split(d,m,'plain',filter),b=split(d,m,'standard',filter);
    pieces.push({id:d.id,mode:m,phase,group,n:a.n,win:a.win,plain:a.base,standard:b.base,rate:round(100*a.win/a.n),
      pp:a.pp,altPP:b.pp,minPP:Math.min(a.pp,b.pp),gain:a.gain,loss:a.loss,altGain:b.gain,altLoss:b.loss});
  }
  return pieces;
}
function report(root,rows=list(),options={}) {
  const result=[],modes=[],pairs=[],by=[];
  for(const phase of options.phases||['final','hard']){
    const boards=field(phase);
    const {n,series}=(options.settings||settings)[phase];
    for(const row of rows) {
      const {id,selected}=row;
      const info=(options.entry||entry)(row);
      const dir=path.join(root,(options.prefix||'')+phase);
      const d=checked(dir,id,boards.map(b=>b.id),info.modes,n,series);
      const subject={...(options.tag||tag)(row),phase,reason:row.reason||''};
      const all=d.modes.map(m=>{
        const r=summary(d,m);
        const extra={...special(d,m),...evaluate(d,r)};
        return {...subject,...r,...extra};
      });
      modes.push(...all);
      const summaryRow=metrics(d,selected,all,true);
      const groups=slices(d,selected,boards,phase);
      const pick=k=>groups.find(r=>r.group===k)?.minPP??'';
      by.push(...groups);
      result.push({...subject,...summaryRow,normalPP:pick('normal'),awarePP:pick('aware'),
        sepPP:pick('m202409'),novPP:pick('m202511')});
      for(const [mode,ref] of (options.contrasts||contrasts)(d,selected,row)){
        const paired=pair(d,[mode,ref],false);
        let ci;
        if(mode===selected&&['plain','standard'].includes(ref)) {
          const s=summaryRow;
          ci=ref==='plain'?{blocks:s.blocks,low:s.low,high:s.high}:{blocks:s.blocks,low:s.altLow,high:s.altHigh};
        } else {
          const {blocks,low,high}=pair(d,[mode,ref],true);
          ci={blocks,low,high};
        }
        if(paired.gain-paired.loss!==paired.lift)throw Error('Unpaired data '+id);
        pairs.push({id,phase,...paired,...ci});
      }
    }
  }
  result.sort((a,b)=>a.phase.localeCompare(b.phase)||b.minFocus-a.minFocus||b.minPP-a.minPP);
  return {result,modes,pairs,by};
}
function save({result,modes,pairs,by},file) {
  const phases=[...new Set(result.map(r=>r.phase))];
  for(const phase of phases){
    const s=modes.filter(r=>r.phase===phase);
    console.log(phase,s.length,'policies',s.reduce((v,r)=>v+r.n,0),'games',s.reduce((v,r)=>v+r.other,0),'unresolved');
  }
  for(const [suffix,data] of [['',result],['-modes',modes],['-pairs',pairs],['-splits',by]])csv(data,file+suffix+'.csv');
}
module.exports={report,save,contrasts,split,slices};
if(require.main===module){
  const [root,file,ids]=process.argv.slice(2);
  save(report(root,list().filter(r=>!ids||ids.split(',').includes(r.id))),file);
}
