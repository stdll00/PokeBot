// Sensitivity check for single-target Water/Electric attacks diverted to allies.
const {Dex}=require('@pkmn/sim');
const {rows,scenarios,run,batch,makePlan,modesFor}=require('./validate.cjs');
const {play}=require('./play.cjs');
const {anticipate}=require('./forecast.cjs');
const {counter}=require('./counter.cjs');
const {measure,flag}=require('./events.cjs');
const {attack}=require('./attack.cjs');
const {noSpread}=require('./policy.cjs');
const {read,csv,summary}=require('./stats.cjs');
const {choices}=require('./compare.cjs');
const affected=r=>r.family==='surf-drain'||r.family==='surge'&&r.right==='Raichu';
function diverted(p,m,ally) {
  if (!ally?.hp || p.hasAbility(['moldbreaker','propellertail','stalwart']) || m.tracksTarget || m.id==='snipeshot' ||
      !['normal','adjacentFoe','any'].includes(m.target)) return false;
  const water=m.type==='Water'||m.id==='weatherball'&&p.battle.field.isWeather('raindance');
  return (water && ally.hasAbility('stormdrain')) || (m.type==='Electric' && ally.hasAbility('lightningrod'));
}
function avoid(s,a) {
  return a.map((command,i)=>{
    const [verb,id,target]=command.split(' ');
    if (verb!=='move' || !(Number(target)>0)) return command;
    const p=s.active[i], ally=s.active[1-i];
    if (!diverted(p,Dex.moves.get(id),ally)) return command;
    const skip=new Set(noSpread);
    for(const m of p.moveSlots) if (diverted(p,Dex.moves.get(m.id),ally)) skip.add(m.id);
    const tera=command.endsWith(' terastallize');
    const next=attack(s,i,skip,tera);
    if (skip.has(next.split(' ')[1])) return command;
    return next+(tera?' terastallize':'');
  });
}
function simulate(p,board,mode,seed) {
  let changed=false;
  const blue=(b,plan,arm,leads)=>{
    const a=anticipate(b,plan,arm,leads);
    const safe=avoid(b.p1,a);
    if (safe.join()!==a.join()) changed=true;
    return safe;
  };
  const g=play(p,board,mode,seed,{blue,red:counter});
  return measure(g,p) | (changed?flag.pass:0);
}
function report(dir,reference) {
  const chosen=choices([__dirname+'/extended-modes.csv']);
  const out=[];
  for(const row of rows().filter(affected)) {
    const d=read(dir,row.id), old=read(reference,row.id);
    if (d.boards.join()!==old.boards.join() || d.modes.join()!==old.modes.join() || d.n!==old.n ||
        d.series!==old.series || d.series!==2) throw Error('Different runs '+row.id);
    const m=chosen.get(row.id).mode;
    const a=summary(old,m), b=summary(d,m);
    const lines=d.games.flat(), prior=old.games.flat();
    for(const [i,r] of lines.entries()) for(const [j,mask] of r.entries()) {
      if (!(mask&flag.pass) && mask!==prior[i][j]) throw Error('Unexplained change '+row.id+' '+i+' '+j);
    }
    const adjustments=k=>lines.filter(r=>r[d.modes.indexOf(k)]&flag.pass).length;
    out.push({id:row.id,left:row.left,right:row.right,mode:m,n:b.n,
      beforePlain:a.plain,beforeWin:a.win,beforePP:a.liftPP,plain:b.plain,win:b.win,liftPP:b.liftPP,
      adjustedPlain:adjustments('plain'),adjustedGimmick:adjustments(m),points:b.points});
  }
  csv(out);
}
module.exports={affected,diverted,avoid,simulate};
if(require.main===module) {
  const [dir,shard,shards,ids]=process.argv.slice(2);
  if (shard==='report') report(dir,shards);
  else {
    const series=2,fixtures=scenarios('check',2,series);
    const cases=rows().filter(affected).sort((a,b)=>b.id.localeCompare(a.id));
    batch({dir,shard,shards,ids,cases},row=>{
      const p=makePlan(row);
      return run({dir,id:p.id,fixtures,modes:modesFor(p),series,resume:process.env.RESUME==='1',
        simulate:(opp,m,seed)=>simulate(p,opp,m,seed)});
    });
  }
}
