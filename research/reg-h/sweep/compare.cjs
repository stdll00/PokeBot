// Choose the opening ONLY from the first screening, freeze it, then report
// its paired differences on the new opponents. Never cherry-pick per match.
const fs=require('node:fs');
const {rows,modesFor}=require('./validate.cjs');
const {lookup}=require('./history.cjs');
const {read,summary,csv,counts,round,loadCSV}=require('./stats.cjs');
const {flag}=require('./events.cjs');

function choices(files) {
  const byId=new Map();
  for (const file of files) for (const row of loadCSV(file)) {
    if (!['core','once','full'].includes(row.mode)) continue;
    const old=byId.get(row.id);
    if (!old || +old.win<+row.win || (+old.win===+row.win && +old.points<+row.points)) byId.set(row.id,row);
  }
  return byId;
}
function profiles(d,mode,ref='plain') {
  const index=d.modes.indexOf(mode), control=d.modes.indexOf(ref);
  if (index<0 || control<0) throw Error(d.id+' '+mode+'/'+ref);
  const lines=d.games.flat();
  const [normal,aware]=[0,1].map(k=>counts(lines.filter((r,i)=>i%2===k),index,control));
  const stable={standardGain:normal.lift,awareGain:aware.lift,
    standardPlain:normal.plain,standardWin:normal.win,awarePlain:aware.plain,awareWin:aware.win};
  const gained=lines.filter(g=>(g[index]&flag.win) && !(g[control]&flag.win));
  return {...stable,activatedGains:gained.filter(g=>g[index]&flag.engaged).length};
}
function prior(row) {
  // Mechanism-level comparators. These well-known interactions are useful even
  // when a particular partner or alternate form is not in the teammate table.
  if (row.right==='Coalossal') return 'steam-engine';
  if (row.family==='beat-justice') return 'beat-justified';
  if (row.family==='beat-fist') return 'beat-rage';
  if (row.right==='Archaludon' && ['seeds-stamina','beat-stamina'].includes(row.family)) return 'multi-stamina';
  return '';
}
function compare(dir,screen,plans=rows(),partial=false) {
  const hist=lookup();
  const result=[], modes=[];
  let total=0,other=0;
  const expected=loadCSV(__dirname+'/field.csv').filter(x=>x.phase==='check').map(x=>x.id);
  for(const row of plans) {
    if (partial && !fs.existsSync(dir+'/'+row.id+'.json')) continue;
    const d=read(dir,row.id), chosen=screen.get(row.id);
    const order=modesFor(row);
    if (!chosen || d.boards.join()!==expected.join() || d.series!==2 || d.n!==2 || d.modes.join()!==order.join()) {
      throw Error('Inconsistent screen or validation '+row.id);
    }
    const h=hist.get(row.left+'/'+row.right);
    const {id,left,right,family}=row;
    const tag={id,left,right,family,dec:row.frequency,gaps:row.gaps,history:h.band,peak:h.peak,
      directions:h.directions,both:h.both,reference:prior(row)};
    const byMode={};
    for(const mode of d.modes) {
      const m=summary(d,mode);
      const s=profiles(d,mode);
      byMode[mode]=m;
      modes.push({...tag,...m,...s});
      total+=m.n; other+=m.other;
      if (mode==='plain' && m.engaged) throw Error('Unexpected activation in '+id);
    }
    const sel=chosen.mode;
    const c=byMode[sel];
    const {core,once,full,song}=byMode;
    const s=profiles(d,sel);
    result.push({...tag,mode:sel,screenN:chosen.n,screenPlain:chosen.plain,screenWin:chosen.win,
      screenLiftPP:chosen.liftPP,screenPoints:chosen.points,points:c.points,n:c.n,plain:c.plain,
      win:c.win,rate:c.rate,liftPP:c.liftPP,up:c.up,down:c.down,gain:c.gain,loss:c.loss,...s,
      core:core.win,once:once?.win??'',repeatPP:once?round((core.win-once.win)*100/c.n):'',
      full:full?.win??'',song:song?.win??'',engaged:c.engaged,link:c.link,convert:c.convert,
      multi:c.multi,twice:c.twice,winTwice:c.winTwice,perish:c.perish,boom:c.boom,double:c.double,
      friendlyKO:c.friendlyKO,winLink:c.winLink});
  }
  result.sort((a,b)=>b.points-a.points || b.liftPP-a.liftPP || a.id.localeCompare(b.id));
  return {result,modes,total,other};
}
module.exports={choices,profiles,prior,compare};
if (require.main===module) {
  const [dir,file]=process.argv.slice(2);
  const selected=choices([__dirname+'/screen-modes.csv',__dirname+'/extended-modes.csv']);
  const {result,modes,total,other}=compare(dir,selected);
  console.error(result.length,'plans',total,'battles',other,'unresolved');
  csv(result,file&&file+'.csv');
  if (file) csv(modes,file+'-modes.csv');
}
