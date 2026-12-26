// The final list and primary policy are fixed in finalists.csv before playing.
const {pack,paste}=require('./catalog.cjs');
const {play}=require('./play.cjs');
const {counter,active}=require('./counter.cjs');
const {measure}=require('./events.cjs');
const {reserve,swap}=require('./policy.cjs');
const {scenarios,run,batch}=require('./validate.cjs');
const {loadCSV}=require('./stats.cjs');
const {candidates,setup}=require('./lab.cjs');
const tune=require('./tune.cjs');
const {give}=require('./chains.cjs');
function list() {
  const index=new Map(candidates().map(r=>[r.id,r]));
  const primary=new Map(loadCSV(__dirname+'/lab.csv').map(r=>[r.id,r.selected]));
  const plans=loadCSV(__dirname+'/finalists.csv');
  if(new Set(plans.map(r=>r.id)).size!==plans.length) throw Error('Duplicate finalist');
  return plans.map(row=>{
    const source=index.get(row.id);
    if (!source || ['left','right','bench'].some(k=>row[k]!==source[k]) || primary.get(row.id)!==row.selected) {
      throw Error('Incorrect finalist '+row.id);
    }
    return {...source,...row};
  });
}
function revised(p,edit) {
  const team=structuredClone(p.team);
  edit(team);
  return {...p,team,packed:pack(structuredClone(team))};
}
function early(b,p,m,leads) {
  const a=tune.pilot(b,p,m,leads);
  const [l,r]=leads;
  const sub=reserve(b.p1).find(q=>q.species.id==='flamigo');
  if (b.turn===2 && sub && !l.trapped && leads.every((v,i)=>active(v)&&b.p1.active[i]===v) &&
      Math.max(r.boosts.spe,r.boosts.atk)>=2 && r.hp>.15*r.maxhp) a[0]=swap(sub);
  return a;
}
function entry(row) {
  const info=setup(row);
  const {p}=info,sel=row.selected;
  if(!info.allowed.includes(sel)) throw Error('Unexpected primary arm '+row.id);
  const modes=['plain','standard',sel],variants=new Map();
  function add(m,plan,blue,instruction=sel) {
    modes.push(m);
    variants.set(m,{plan,blue,instruction});
  }
  if (p.family==='gift') {
    // Keep the same Instruct rule in all three arms, including when once won.
    for (const arm of ['noGift','unlocked']) {
      const plan=revised(p,team=>{
        team[0].ability=p.left==='Oranguru'?'Telepathy':'Flower Veil';
        if(arm==='unlocked') team[0].item='Covert Cloak';
      });
      add(arm,plan,give,sel==='once'?'once':'noGift');
    }
    if (p.left==='Oranguru') modes.push(sel==='once'?'core':'once');
  } else {
    if (row.bench==='copy') {
      const alt=revised(p,t=>{t[2].ability='Scrappy';});
      add('scrappy',alt,tune.pilot);
      add('early',p,early);
    }
    if(!['salac','boom-last'].includes(p.family)) {
      // Always compare one and two attempts under unconditional play.
      if(sel!=='open') modes.push('open');
      modes.push(tune.arm(p)==='once'?'repeat':'single');
    }
  }
  function simulate(opp,mode,seed,trace=false) {
    if(!modes.includes(mode)) throw Error('Unknown arm '+mode);
    const v=variants.get(mode);
    if(!v) return info.simulate(p,opp,mode,seed,trace);
    const game=play(v.plan,opp,v.instruction,seed,{blue:v.blue,red:counter,trace});
    return measure(game,v.plan);
  }
  return {p,modes,simulate};
}
function experiment(phase,dir,shard,shards,ids,board,mode,rep,rows,prepare,settings) {
  const {series,n}=settings[phase];
  const fixtures=scenarios(phase,n,series);
  if(board) {
    const row=rows.find(r=>r.id===ids);
    const {simulate}=prepare(row);
    const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[rep-1];
    console.log(simulate(opponent,mode,seed,true));
    return;
  }
  batch({dir,shard,shards,ids,cases:rows},row=>{
    const {modes,simulate}=prepare(row);
    return run({dir,id:row.id,fixtures,modes,series,resume:process.env.RESUME==='1',simulate});
  });
}
module.exports={list,entry,experiment,revised};
if(require.main===module) {
  const [phase,dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  const rows=list();
  if (phase==='paste') {
    const {p}=entry(rows.find(r=>r.id===dir));
    console.log(paste(shard==='standard'?p.alt.team||p.standard:p.team));
  } else if (phase==='plans') {
    let count=0;
    for(const row of rows) {
      const {modes}=entry(row);
      count+=modes.length;
      console.log(row.id,modes.join(' '));
    }
    console.log(rows.length,'plans',count,'policies');
  } else {
    if(!['final','hard'].includes(phase)) throw Error('Use final or hard');
    experiment(phase,dir,shard,shards,ids,board,mode,rep,rows,entry,tune.settings);
  }
}
