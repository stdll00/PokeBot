const {csv,summary,read}=require('./stats.cjs');
const {flag}=require('./events.cjs');
const eject=require('./eject.cjs'), chains=require('./chains.cjs');
const {profiles}=require('./compare.cjs');
const markers=['button','tag','gift','copy','instruct','chain','last'];
function special(d,mode) {
  const i=d.modes.indexOf(mode);
  const games=d.games.flat().map(row=>row[i]);
  const out={};
  for(const k of markers) {
    const matches=games.filter(x=>x&flag[k]);
    out[k]=matches.length;
    out['win'+k[0].toUpperCase()+k.slice(1)]=matches.filter(x=>x&flag.win).length;
  }
  return out;
}
function summarize(dir,collection,file) {
  const records=collection==='eject'?eject.catalog():chains.list();
  const make=collection==='eject'?eject.team:chains.team;
  const series=collection==='eject'?3:4;
  const rows=[];
  for(const r of records) {
    const p=make(r), d=read(dir,r.id);
    if (d.series!==series || d.n!==(series===3?4:2) || d.boards.length!==48 || d.modes.join()!==p.modes.join()) {
      throw Error('Wrong settings for '+p.id);
    }
    for(const m of d.modes) rows.push({...r,...summary(d,m),...profiles(d,m),...special(d,m)});
  }
  console.error(records.length,'plans',rows.reduce((s,r)=>s+r.n,0),'battles',rows.reduce((s,r)=>s+r.other,0),'non-decisions');
  csv(rows,file);
}
module.exports={special,summarize};
if(require.main===module) {
  const [dir,collection,file]=process.argv.slice(2);
  if (!['eject','chain'].includes(collection)) throw Error('Use directory, eject or chain, optional output file');
  summarize(dir,collection,file);
}
