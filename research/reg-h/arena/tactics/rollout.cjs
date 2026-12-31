'use strict';
// Play a position out to the end instead of scoring it after one turn.
// Both sides use the standard AI after the first turn, so a move that only
// pays off two or three turns later can still be seen.
const {core,create}=require('./engine.cjs');
const {Battle}=core;
const game=create(),wide=create({wide:14});
const {choices,resolve,baseline,utility,order}=game;
const level='normal';
function policy(sim,teams,i){
  const s=sim.sides[i];
  if(!s.requestState)return null;
  const list=choices(s);
  return list.length===1?list[0]:baseline(s,teams[i],level,list);
}
// Win probability for side i after orders [ours, reply] on the next turn.
function playout(state,teams,i,ours,reply,seed,limit=14){
  const sim=Battle.fromJSON({...state,prng:seed,prngSeed:seed,log:[],inputLog:[]});
  try{
    try{resolve(sim,i===0?[ours,reply]:[reply,ours]);}catch{return null;}
    const last=sim.turn+limit;
    let guard=0;
    try{
      while(!sim.ended&&sim.turn<last&&guard++<80)resolve(sim,[0,1].map(k=>policy(sim,teams,k)));
    }catch{}
    if(sim.ended)return sim.winner===sim.sides[i].name?1:sim.winner?0:.5;
    const d=utility(sim.sides[i])-utility(sim.sides[1-i]);
    return 1/(1+Math.exp(-d*.9));
  }finally{sim.destroy();}
}
const seedOf=(turn,k)=>[911+k*7,turn+1,k+1,4242];
// Orders we expect from the other side.
//  mirror: the expert AI's own order. Against that same AI this is a perfect
//          prediction, so results with it say nothing about other opponents.
//  spread: the standard AI's order, the simple attack and a sample of the
//          expert's candidate list (protects, switches, other targets).
function replies(b,i,teams,model='spread'){
  const foe=b.sides[1-i];
  if(!foe.requestState)return [null];
  const list=choices(foe);
  const guess=baseline(foe,teams[1-i],'normal',list);
  if(model==='mirror'){
    const a=game.decide(b,1-i,teams,'expert');
    return order(a)===order(guess)?[a]:[a,a,guess];
  }
  const out=[guess,baseline(foe,{},'easy',list)];
  const pool=game.candidates(foe,guess,list).filter(p=>!out.some(q=>order(q)===order(p)));
  // Spread the sample over the list, the same way for every turn.
  for(let k=0;k<Math.min(4,pool.length);k++)out.push(pool[Math.floor(k*pool.length/Math.min(4,pool.length))]);
  return out;
}
// Successive halving: every option gets a few playouts, the best get more.
function search(b,i,teams,{pool,stages=[[3,12],[6,5],[18,2]],keep,model}={}){
  const s=b.sides[i],state=b.toJSON(),rep=replies(b,i,teams,model);
  const live=pool.map(p=>({p,key:order(p),sum:0,n:0}));
  let alive=live,k=0;
  for(const [n,left] of stages){
    for(let t=0;t<n;t++,k++){
      const r=rep[k%rep.length];
      for(const o of alive){
        const v=playout(state,teams,i,o.p,r,seedOf(b.turn,k));
        if(v!==null){o.sum+=v;o.n++;}
      }
    }
    alive=alive.filter(o=>o.n).sort((x,y)=>y.sum/y.n-x.sum/x.n);
    const kept=alive.slice(0,left),must=keep&&alive.find(o=>o.key===keep);
    if(must&&!kept.includes(must))kept.push(must);
    alive=kept;
  }
  return {alive,live,replies:rep,state};
}
// A slow player for research: same candidates as the expert AI plus the
// ones it filters out, judged by playouts.
function decide(b,i,teams,{fallback='expert',stages,model}={}){
  const s=b.sides[i],list=s.requestState?choices(s):[];
  if(!list.length)return null;
  if(list.length===1)return list[0];
  if(s.requestState!=='move')return baseline(s,teams[i],'expert',list);
  const base=baseline(s,teams[i],'expert',list),pool=wide.candidates(s,base,list);
  const expert=game.decide(b,i,teams,fallback),key=order(expert);
  if(!pool.some(p=>order(p)===key))pool.unshift(expert);
  const {alive}=search(b,i,teams,{pool,stages,keep:key,model});
  const own=alive.find(o=>o.key===key),best=alive[0];
  // Leave the expert's order only for a visible margin.
  return own&&best.sum/best.n-own.sum/own.n<.04?own.p:best.p;
}
module.exports={core,game,wide,playout,search,decide,replies,seedOf,policy};
