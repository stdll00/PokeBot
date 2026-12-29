'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {game,roster,core}=require('./bench.cjs');
const {seeds}=require('../sweep/play.cjs');
const {csv}=require('../sweep/stats.cjs');
const field=roster.filter(t=>!t.trigger);
const logSample=t=>Number(t.id.slice(-3))<=20;
const levelFor={combo:'combo',normal:'normal',expert:'expert',scrappy:'combo',noBeam:'combo',solo:'combo'};

// Controls keep the original sets and the same post-opening search.
// In particular, solo still asks the right-hand Blastoise to set up.
function team(id,policy){
  const t=structuredClone(roster.find(t=>t.id===id));
  if(!t)throw Error('Unknown preset '+id);
  if(policy==='noBeam')t.stack.beam=false;
  if(policy==='solo')t.relay.support=false;
  if(policy==='scrappy'){
    const sets=core.Teams.unpack(t.packed);
    sets.find(s=>s.species==='Flamigo').ability='Scrappy';
    t.packed=core.Teams.pack(sets);
  }
  return t;
}
function play(plan,opp,policy,series,i,round,trace=false){
  // Alternate seats within each round, and reverse the seats in the next.
  const side=(i+round)%2;
  const level=levelFor[policy];
  if(!level)throw Error('Invalid policy '+policy);
  const teams=side?[opp,plan]:[plan,opp];
  const b=game.start(teams,seeds(series,i,1)[0]);
  const us=b.sides[side];
  // Measure copied stages at activation, before a Haze, hit or switch.
  const stats=['atk','def','spa','spd','spe'];
  const ranks=p=>stats.reduce((v,k)=>v+Math.max(0,p.boosts[k]),0);
  let first='',copy=0,psych=0;
  const add=b.add;
  Object.defineProperty(b,'add',{value:function(event,p,from,detail){
    if(event==='-copyboost'&&p?.side===us&&from?.side===us){
      if(detail==='[from] ability: Costar')copy=Math.max(copy,ranks(p));
      if(detail==='[from] move: Psych Up')psych=Math.max(psych,ranks(p));
    }
    return add.apply(this,arguments);
  }});
  try{
    for(let n=0;!b.ended;n++){
      if(n>600||b.turn>300)throw Error(plan.id+' '+opp.id);
      const orders=teams.map((_,k)=>game.decide(b,k,teams,k===side?level:'expert'));
      if(n===0)first=game.order(orders[side]).replace(', ',' / ');
      game.resolve(b,orders);
    }
    if(trace)console.error(b.log.join('\n'));
    const lines=b.log.filter(l=>l.split('|')[2]?.startsWith(us.id));
    const beam=+lines.some(l=>l.startsWith('|-ability|')&&l.includes('|Simple|[from] move: Simple Beam'));
    const commander=+lines.some(l=>l.includes('|ability: Commander|'));
    const smash=+lines.some(l=>l.startsWith('|move|')&&l.includes('|Shell Smash|'));
    const explosions=lines.filter(l=>l.startsWith('|move|')&&l.includes('|Explosion|')).length;
    return {win:+(b.winner===us.name),draw:+!b.winner,turn:b.turn,first,copy,psych,beam,commander,smash,explosions};
  }finally{b.destroy();}
}
function run(name,dir,shard,shards){
  const list=studies[name];
  if(!list||!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error('Invalid arguments');
  const opponents=name==='logs'?JSON.parse(fs.readFileSync(path.join(dir,'relay-field.json')))
    .filter(logSample):field;
  if(opponents.length!==(name==='logs'?100:24))throw Error('Missing teams');
  const rows=[];
  for(const [id,policy,series,count] of list){
    const plan=team(id,policy);
    for(let round=0;round<count;round++)for(const [j,opp] of opponents.entries()){
      const i=opponents.length*round+j;
      if(i%shards!==shard)continue;
      rows.push({id,policy,series,round,opp:opp.id,index:i,...play(plan,opp,policy,series,i,round)});
    }
    console.log(id,policy,rows.length);
  }
  csv(rows,path.join(dir,name+'-'+shard+'.csv'));
}
const screen=['SB06','RL02','SB02','RL03','B006','RL11','J040','SB01'].map(id=>[id,'expert',80,1]);
const opening=['SB06','RL02','SB02','RL03','B006','RL11'].flatMap(id=>['combo','normal'].map(level=>[id,level,80,1]));
opening.push(['swift','normal',80,1],['sand','normal',80,1]);
const confirm=['SB02','SB06','RL02','RL03'].flatMap(id=>['combo','normal',id.startsWith('SB')?'noBeam':'solo','scrappy'].map(p=>[id,p,81,4]));
const logs=['SB02','SB06'].flatMap(id=>['combo','normal','noBeam','scrappy'].map(p=>[id,p,82,1]));
const studies={screen,opening,confirm,logs};
module.exports={field,team,play,studies,logSample};
if(require.main===module){
  const [name,dir,shard='0',shards='1']=process.argv.slice(2);
  run(name,dir,+shard,+shards);
}
