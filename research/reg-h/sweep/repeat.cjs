'use strict';
// Decompose a paired change by events observed under the repeat policy.
// These categories describe the changed games. They are not random assignments.
const path=require('node:path');
const assert=require('node:assert/strict');
const {flag}=require('./events.cjs');
const {loadCSV,read,csv,summary}=require('./stats.cjs');
function classify(a,b) {
  if(a&flag.twice)return a&flag.repeatBoost?'boostTwice':'touchTwice';
  if((a&flag.link)&&!(b&flag.link))return 'newActivation';
  return 'other';
}
function explain(d,phase,mode,ref){
  const i=d.modes.indexOf(mode),j=d.modes.indexOf(ref);
  assert(i>=0&&j>=0);
  const groups=['all','boostTwice','touchTwice','newActivation','other'].map(group=>({
    id:d.id,phase,mode,ref,group,n:0,win:0,refWin:0,gain:0,loss:0,delta:0,friendlyKO:0,
    gainExample:'',lossExample:'',
  }));
  for(const [h,games] of d.games.entries())for(const [k,x] of games.entries()){
    const a=x[i],b=x[j],w=a&flag.win,v=b&flag.win;
    const example=d.boards[h]+' '+(k+1);
    const label=classify(a,b);
    for(const g of groups){
      if(g.group!=='all'&&g.group!==label)continue;
      g.n++;g.win+=w;g.refWin+=v;g.delta+=w-v;
      g.friendlyKO+=!!(a&flag.friendlyKO);
      if(w>v){g.gain++;g.gainExample||=example;}
      if(w<v){g.loss++;g.lossExample||=example;}
    }
  }
  const base=summary(d,mode,ref);
  for(const key of ['n','win','refWin','gain','loss','delta','friendlyKO']){
    assert.equal(groups[0][key],groups.slice(1).reduce((sum,g)=>sum+g[key],0));
    assert.equal(groups[0][key],base[({refWin:'plain',delta:'lift'})[key]||key]);
  }
  return groups;
}
function report(root,kind){
  const trial=kind==='trial';
  const rows=trial?[{id:'L102'}]:loadCSV(path.join(__dirname,kind+'-confirm.csv')).filter(r=>r.id.startsWith('U'));
  const out=[];
  for(const phase of ['final','hard'])for(const row of rows){
    const d=read(path.join(root,phase),row.id);
    const hard=phase==='hard';
    const series={trial:6,sneak:13,extra:15}[kind]+Number(hard);
    assert.equal(d.series,series);
    assert.equal(d.n,(kind==='extra'?4:8)*(hard?2:1));
    assert.equal(d.boards.length,hard?24:192);
    if(!trial)assert.equal(d.modes.join('|'),row.modes);
    const ref=trial?'single':'open';
    for(const mode of trial?['open']:['repeat','careful','speed'].filter(m=>d.modes.includes(m))){
      out.push(...explain(d,phase,mode,ref));
    }
  }
  return out;
}
module.exports={classify,explain,report};
if(require.main===module) {
  const [root,kind,file]=process.argv.slice(2);
  csv(report(root,kind),file);
}
