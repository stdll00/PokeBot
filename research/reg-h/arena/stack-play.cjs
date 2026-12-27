'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {readData,months}=require('./pvp.cjs');
const {build,modesFor}=require('./stack.cjs');
const {game,roster,core}=require('./bench.cjs');
const {phases}=require('./stack-report.cjs');
const {seeds}=require('../sweep/play.cjs');
const {csv}=require('../sweep/stats.cjs');

// Disjoint rosters by species, sampling one side from a fresh log after
// the 400 openings per month used for the action comparison.
function sample(dir){
  const data=readData(dir),used=new Set(),out=[];
  // Finish all five initial months before drawing the independent retest.
  for(const fresh of [false,true])for(const m of months){
    let count=0;
    for(const r of data.filter(x=>x.month===m).slice(400)){
      const side=parseInt(r.key.at(-1),16)%2;
      const names=r.species[side].slice(0,4);
      const key=[...names].sort().join('/');
      if(used.has(key))continue;
      used.add(key);
      const phase=fresh?'fresh':count<10?'screen':'check';
      const id=(fresh?'F':'')+m+'-'+String(++count).padStart(2,'0');
      out.push({phase,id,key:r.key,side,packed:r.teams[side].packed});
      if(count===(fresh?60:50))break;
    }
    if(count!==(fresh?60:50))throw Error('Too few opponents');
  }
  // The public archive includes a few off-format sheets, and missing
  // spreads are encoded as zero EVs. Replace such draws in the same month
  // without changing any other pairing, seat, or seed.
  const validator=core.TeamValidator.get(game.formatid);
  const legal=packed=>!validator.validateTeam(core.Teams.unpack(packed));
  const selected=new Set(out.map(x=>x.key));
  for(const entry of out){
    if(legal(entry.packed))continue;
    const month=entry.id.replace(/^F/,'').split('-')[0];
    for(const r of data.filter(x=>x.month===month).slice(400)){
      if(selected.has(r.key))continue;
      const side=parseInt(r.key.at(-1),16)%2;
      const key=[...r.species[side].slice(0,4)].sort().join('/');
      if(used.has(key)||!legal(r.teams[side].packed))continue;
      used.add(key);
      selected.add(r.key);
      Object.assign(entry,{key:r.key,side,packed:r.teams[side].packed});
      break;
    }
    if(!legal(entry.packed))throw Error('No legal replacement for '+entry.id);
  }
  fs.writeFileSync(path.join(dir,'stack-field.json'),JSON.stringify(out));
}
function observe(b,side,ace,onCopy){
  const stats=['atk','def','spa','spd','spe'];
  const score=p=>stats.reduce((n,k)=>n+Math.max(0,p.boosts[k]),0);
  const result={beam:0,commander:0,copy:0,spread:'-',copyTurn:0,boostedCopy:0};
  const add=b.add;
  // Snapshot the ranks exactly at Costar activation, before any reply or KO.
  Object.defineProperty(b,'add',{value:function(event,p,from,detail){
    if(p?.side===side&&event==='-copyboost'&&from===ace){
      const ranks=score(p);
      onCopy?.(detail,ranks);
      if(detail==='[from] ability: Costar'&&ranks>result.copy){
        result.copy=ranks;
        result.copyTurn=b.turn;
        result.spread=stats.map(k=>p.boosts[k]).join('/');
        result.boostedCopy=Number(ace.ability==='simple');
      }
    }
    return add.apply(this,arguments);
  }});
  return ()=>{
    const who=side.id;
    for(const line of b.log){
      if(line.startsWith('|-ability|'+who)&&line.includes(': '+ace.name+'|Simple|[from] move: Simple Beam'))result.beam=1;
      if(line.startsWith('|-activate|'+who)&&line.includes('|ability: Commander|'))result.commander=1;
    }
    return result;
  };
}
function match(plan,opp,index,phase,trace=false,observer=observe){
  const side=index%2,level=phase==='expert'?'expert':'normal';
  const seed=seeds({screen:70,check:71,expert:72,fresh:73,holdout:74}[phase],index,1)[0];
  const teams=side?[opp,plan]:[plan,opp];
  const b=game.start(teams,seed);
  try{
    const us=b.sides[side],ace=us.pokemon.find(p=>p.species.name===plan.ace);
    if(!ace)throw Error('Missing booster '+plan.id);
    const collect=observer(b,us,ace);
    for(let n=0;!b.ended;n++){
      // Smeargle vs a Ghost can go to Struggle after exhausting status moves.
      if(n>600||b.turn>300)throw Error('Turn cap '+plan.id+' '+opp.id);
      const orders=teams.map((_,i)=>game.decide(b,i,teams,i===side?'normal':level));
      if(trace)console.error(b.turn,orders.map(o=>o&&game.order(o)));
      game.resolve(b,orders);
    }
    if(trace)console.error(b.log.join('\n'));
    return {win:+(b.winner===us.name),draw:+!b.winner,...collect()};
  }finally{b.destroy();}
}
function run(phase,dir,ids,shard,shards,study={build,modesFor,observe,prefix:'stack'}){
  if(!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error('Invalid worker index');
  const pool=study.pool||phase;
  const field=pool==='expert'?roster.filter(t=>!t.trigger):
    JSON.parse(fs.readFileSync(path.join(dir,study.fieldFile||'stack-field.json'))).filter(r=>r.phase===pool);
  const rows=[];
  for(const id of ids){
    const modes=study.modesFor(id,phase);
    const plans=modes.map(m=>study.build(id,m));
    for(const [i,opp] of field.entries()){
      if(i%shards!==shard)continue;
      for(const [k,mode] of modes.entries()){
        rows.push({id,mode,opp:opp.id,index:i,...match(plans[k],opp,i,pool,false,study.observe)});
      }
    }
    console.log(phase,shard,id,rows.length);
  }
  csv(rows,path.join(dir,study.prefix+'-'+phase+'-'+shard+'.csv'));
}
module.exports={sample,match,run,observe};
if(require.main===module){
  const [phase,dir,ids,shard='0',shards='1']=process.argv.slice(2);
  if(phase==='sample')sample(dir);
  else run(phase,dir,!ids||ids==='all'?phases[phase]:ids.split(','),+shard,+shards);
}
