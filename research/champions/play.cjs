'use strict';
const {Battle,formatid,format,seeds}=require('./rules.cjs');
const {field}=require('./field.cjs');
const {list,configure}=require('./teams.cjs');
const {pilot}=require('./policy.cjs');
const {defend,live,bench,allyName,swap}=require('./actions.cjs');
function logOf(raw) {
  // Initial abilities (in particular Commander and Intimidate) precede turn 1.
  const start=raw.indexOf('|start');
  if(start<0||!raw.includes('|turn|1'))throw Error('Unstarted battle');
  const out=[];
  for(let i=start;i<raw.length;i++){
    if(raw[i].startsWith('|split|')) {out.push(raw[i+1]);i+=2;}
    else if(raw[i]!=='|'&&!raw[i].startsWith('|t:|'))out.push(raw[i]);
  }
  return out;
}
function choose(b,s,move){
  if(!b.choose(s.id,move))throw Error([s.id,b.turn,move,s.choice.error].join(' '));
}
function switchIn(b,plan) {
  const s=b.p1;
  if(plan.family==='sushi' && s.requestState==='switch' && s.active.some(t=>live(t)&&allyName(t)==='Dondozo'&&t.volatiles.commanded)){
    const sub=bench(s).find(t=>allyName(t)==='Flamigo');
    const forced=s.activeRequest.forceSwitch||[];
    if(sub&&forced.filter(Boolean).length===1) {
      const command=forced.map(v=>v?swap(sub):'pass').join(', ');
      if(!s.choose(command))throw Error('Sushi switch: '+s.choice.error);
      b.p2.autoChoose();
      b.commitChoices();
      return;
    }
  }
  b.makeChoices();
}
function play(plan,opponent,seed,opt={}) {
  const b=new Battle({format,formatid,seed:[...seed]});
  const states=[],actions=[];
  try {
    b.setPlayer('p1',{name:'Blue',team:plan.packed});
    b.setPlayer('p2',{name:'Red',team:opponent.packed});
    choose(b,b.p1,'team '+plan.order);
    choose(b,b.p2,'team '+(opponent.order||'1234'));
    if (b.p1.pokemon.length!==4||b.p2.pokemon.length!==4)throw Error('Expected four per side');
    let loops=0;
    while(!b.ended&&b.turn<=24) {
      if(++loops>120)throw Error('Stalled battle');
      if(b.requestState==='switch'){switchIn(b,plan);continue;}
      if(b.requestState!=='move')throw Error('Unexpected request '+b.requestState);
      const blue=(opt.blue||pilot)(b,plan);
      const red=(opt.red||defend)(b,opponent);
      actions.push({blue,red});
      states.push(b.p1.active.map(p=>live(p)?{name:allyName(p),species:p.species.name,ability:p.ability,
        boosts:{...p.boosts},hp:p.hp,status:p.status,item:p.item}:null));
      choose(b,b.p1,blue.join(', '));
      choose(b,b.p2,red.join(', '));
    }
    const log=logOf(b.log);
    if(opt.trace) console.log(log.join('\n'));
    return {winner:b.winner||'',turns:b.turn,log,states,actions};
  }catch(e) {
    console.error(plan.id,plan.mode,opponent.id,seed,b.log.slice(-12));
    throw e;
  }finally{b.destroy();}
}
const settings={screen:{n:4,series:1},tune:{n:4,series:2},test:{n:8,series:3}};
function schedule(phase,options=settings[phase]) {
  return field(phase).map((board,i)=>({id:board.id,samples:seeds(options.series,i,options.n).map((seed,k)=>({
    opponent:{...board,aware:!!(k%2)},seed,
  }))}));
}
module.exports={logOf,play,schedule,settings};
if(require.main===module) {
  const [id,board,mode,k='1']=process.argv.slice(2);
  const row=list().find(p=>p.id===id);
  const phase=({S:'screen',T:'tune',V:'test'})[board?.[0]];
  if(!row||!phase||!row.modes.includes(mode||row.selected))throw Error('Use plan, board, policy and repetition');
  const plan=configure(row,mode||row.selected);
  const {opponent,seed}=schedule(phase).find(f=>f.id===board).samples[+k-1];
  play(plan,opponent,seed,{trace:true});
}
