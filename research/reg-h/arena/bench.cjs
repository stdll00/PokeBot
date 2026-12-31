'use strict';
const core=require('./core.cjs');
const game=require('../../../docs/game.js')(core);
const {roster}=require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/../../../docs/roster.js','utf8')+';Roster');
function duel(teams,levels,seed){
  const b=game.start(teams,seed);
  try{
    let n=0;
    while(!b.ended&&b.turn<60){
      if(++n>140)throw Error('No progress');
      const plans=teams.map((_,i)=>game.decide(b,i,teams,levels[i]));
      game.resolve(b,plans);
    }
    return [b.winner||'draw',b.turn];
  }catch(e){
    console.error(teams.map(t=>t.id),levels,seed,b.turn,b.log.slice(-8));throw e;
  }finally{b.destroy();}
}
// Fixed game i: a research team (standard AI) against an opponent team.
const pairing=i=>({teams:[roster[i%10],roster[10+(i*7)%24]],seed:[426,8,991,i]});
module.exports={game,roster,duel,core,pairing};
if(require.main===module){
  const [count=24,level='expert',start=0,step=1]=process.argv.slice(2);
  const tally={P1:0,P2:0,draw:0};
  for(let i=+start;i<+count;i+=+step){
    const {teams:[a,b],seed}=pairing(i);
    const [win,turn]=duel([a,b],['normal',level],seed);
    tally[win]++;
    console.log(i,a.id,b.id,win,turn);
  }
  console.log(level,tally);
}
