// Count outcomes and also compare each additional step with the same plan
// minus just that step. Preserve every arm, including failures and ties.
const path=require('node:path');
const {flag}=require('./events.cjs');
const {read,summary,csv,loadCSV,round}=require('./stats.cjs');
const {special}=require('./special.cjs');
const {evaluate}=require('./scoring.cjs');
const {test,markers}=require('./witness.cjs');
const sources={
  relay:{module:require('./relay.cjs'),series:9},
  mawile:{module:require('./mawile.cjs'),series:10},
  blast:{module:require('./blast.cjs'),series:11},
  unlisted:{module:require('./unlisted.cjs'),series:12},
};
const comparisons={
  unlisted:[['open','plain'],['open','standard'],['select','open'],['repeat','open']],
  relay:[['hit','plain'],['early','hit'],['early','scrappy'],['hit','natural'],['aid','noAid'],
    ['aid','hit'],['psych','hit'],['safePsych','guard'],['safePsych','psych'],['guard','hit'],
    ['early','swapOnly'],['wait','hit']],
  mawile:[['hit','plain'],['psych','switch'],['wait','hit'],['quake','hit'],['quakePsych','quake'],
    ['both','quakeGuard'],['both','quakePsych'],['quakeGuard','quake']],
  blast:[['once','plain'],['twice','once'],['loop','twice'],['sitrus','twice'],['select','loop'],
    ['guard','once'],['twoGuard','twice'],['song','plain'],['loopSong','loop']],
};
function attention(d,mode) {
  const i=d.modes.indexOf(mode);
  let finisher=0,helped=0,positiveCopy=0;
  for (const row of d.games.flat()) {
    const v=row[i];
    if (!(v&flag.win))continue;
    // Positive stages were actually carried, or a revived attacker damaged
    // an opponent. A species' mere presence never qualifies.
    if (test(v,'psych')||test(v,'costar'))positiveCopy++;
    if (test(v,'copyKO') || test(v,'third'))finisher++;
    if ((test(v,'redirected')||test(v,'help')) && (test(v,'anger') || (v&flag.boom))) helped++;
  }
  return {winPositiveCopy:positiveCopy,winFinish:finisher,winAssisted:helped};
}
function observed(d,m) {
  const standard=d.modes.includes('standard');
  const stats=summary(d,m);
  const alt=standard?summary(d,m,'standard'):null;
  const extra=markers(d,m),steps=attention(d,m);
  // Narrow the raw Costar message to a verified transfer of positive boosts.
  const adjusted={...d,games:d.games.map(board=>board.map(row=>row.map(v=>
    (v&flag.copy) && !test(v,'costar') ? v-flag.copy : v)))};
  const a=evaluate(adjusted,stats);
  const refFocus=alt?evaluate(adjusted,alt).focus:a.focus;
  const minFocus=Math.min(a.focus,refFocus);
  const credit=5*(steps.winFinish+steps.winAssisted)/stats.n;
  return {...stats,...a,...special(d,m),...extra,...steps,standard:alt?.plain??'',altPP:alt?.liftPP??'',
    minPP:Math.min(stats.liftPP,alt?.liftPP??Infinity),minFocus,extra:round(credit),romance:round(minFocus+credit)};
}
function pair(d,[mode,ref],cluster=false) {
  const a=summary(d,mode,ref,cluster?d.boards:undefined);
  const {win,n,plain,lift,liftPP,gain,loss,up,down}=a;
  return {mode,ref,n,refWin:plain,win,lift,liftPP,gain,loss,up,down,
    ...(cluster?{blocks:a.blocks,low:a.low,high:a.high}:{})};
}
function collect(dir,kind,ids) {
  const {module:lib,series}=sources[kind];
  const historical=kind==='mawile';
  const boards=historical?lib.field().map(b=>b.id):loadCSV(__dirname+'/field.csv').filter(r=>r.phase==='tune').map(r=>r.id);
  const modes=[],pairs=[],best=[];
  for(const row of lib.list()) {
    if(ids && !ids.includes(row.id)) continue;
    const p=lib.team(row), d=read(dir,row.id);
    if(d.series!==series||d.n!==(historical?4:2)||d.boards.join()!==boards.join()||d.modes.join()!==p.modes.join()) {
      throw Error('Invalid comparison '+d.id);
    }
    // The relay catalog uses "third" for a species. The event counter
    // with that name records battles with a third successful Explosion.
    const label={...row};
    if(kind==='relay') {
      label.thirdSpecies=label.third;
      delete label.third;
    }
    const all=d.modes.map(m=>({...label,...observed(d,m)}));
    for (const r of all) {
      if (r.anger>r.crit || r.reviveBoom>r.double || r.third>r.reviveBoom ||
          r.redirected>r.support || r.copyKO>r.copyHit || r.winFinish>r.win || r.winAssisted>r.win ||
          r.maxCopy>r.psych+r.costar || r.copyHit>r.psych+r.costar) throw Error('Inconsistent events '+row.id+' '+r.mode);
    }
    modes.push(...all);
    const main=all.filter(r=>!['plain','standard','noAid','scrappy','natural','swapOnly','song'].includes(r.mode));
    main.sort((a,b)=>b.win-a.win || b.romance-a.romance);
    best.push(main[0]);
    for(const pairSpec of comparisons[kind]) if(pairSpec.every(m=>d.modes.includes(m))) {
      pairs.push({...label,...pair(d,pairSpec)});
    }
  }
  best.sort((a,b)=>b.romance-a.romance || b.minPP-a.minPP);
  return {modes,pairs,best};
}
module.exports={sources,comparisons,attention,observed,pair,collect};
if(require.main===module) {
  const [root,kind,file,ids]=process.argv.slice(2);
  const {modes,pairs,best}=collect(path.join(root,kind),kind,ids?.split(','));
  console.log(best.length,'plans',modes.reduce((s,r)=>s+r.n,0),'games',
    modes.reduce((s,r)=>s+r.other,0),'unresolved');
  csv(modes,file+'-modes.csv');
  csv(pairs,file+'-pairs.csv');
  csv(best,file+'.csv');
}
