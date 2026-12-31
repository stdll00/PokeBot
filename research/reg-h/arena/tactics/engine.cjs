'use strict';
// The site's AI with two research hooks. docs/game.js itself is not modified.
//  1. team.script: per-turn orders for the two original leads. A blank slot
//     is chosen by the normal expert search with the scripted slot fixed.
//  2. options.wide: the search also tries status moves and moves aimed at
//     the ally, which docs/game.js scores too low to reach the simulation.
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const core=require('../core.cjs');
const file=path.resolve(__dirname,'../../../../docs/game.js');
function replace(text,from,to){
  if(text.split(from).length!==2)throw Error('docs/game.js changed near: '+from.slice(0,50));
  return text.replace(from,()=>to);
}
let source=fs.readFileSync(file,'utf8');
// The opponent predicts scripted orders exactly like the site's own openings.
source=replace(source,'    if(team.id===\'B006\')endgame(s,cmds);\n    return cmds;',
  '    if(team.id===\'B006\')endgame(s,cmds);\n    for(const [i,c] of script(s,team).entries())if(c)cmds[i]=c;\n    return cmds;');
source=replace(source,'  function baseline(s,team,level,options){',`  // Orders for this turn, or blanks when the line no longer applies.
  function script(s,team){
    const step=team.script?.[s.battle.turn-1];
    if(!step||s.requestState!=='move')return ['',''];
    const names=step.who||team.leads;
    if(s.active.some((p,i)=>names[i]&&(!active(p)||p.species.id!==names[i])))return ['',''];
    if(step.when&&!step.when.every(([i,k,v])=>k==='ability'?s.active[i].ability===v:
      k==='item'?s.active[i].item===v:k==='boost'?s.active[i].boosts[v]>0:k==='volatile'?!!s.active[i].volatiles[v]:true))return ['',''];
    return step.do.map((c,i)=>{
      if(!c)return '';
      const [kind,id,...rest]=c.split(' ');
      if(kind==='switch'){
        const k=s.pokemon.findIndex((p,j)=>j>=2&&occupied(p)&&p.species.id===id);
        return k<0||s.active[i].trapped?'':'switch '+(k+1);
      }
      const req=s.activeRequest.active[i];
      if(!req?.moves.some(m=>m.id===id&&!m.disabled))return '';
      const m=Dex.moves.get(id),tera=rest.includes('tera')&&req.canTerastallize;
      let loc=rest.find(v=>/^-?[12]$/.test(v))||'';
      if(rest.includes('foe')){
        const foes=s.foe.active.filter(active);
        if(!foes.length)return '';
        const p=s.active[i],value=t=>m.category==='Status'?Math.max(...t.baseStoredStats?[t.storedStats.atk,t.storedStats.spa]:[0])/300+t.hp/t.maxhp:rank(p,t,m,false,p.teraType);
        loc=foes.slice().sort((a,b)=>value(b)-value(a))[0].position+1;
      }
      return 'move '+id+(loc?' '+loc:'')+(tera?' terastallize':'');
    });
  }
  function baseline(s,team,level,options){
    if(s.requestState==='switch'){
      // Who comes in after Shed Tail or a pivot on a scripted turn.
      const send=team.script?.[s.battle.turn-1]?.send;
      const entry=send&&options.find(p=>p.some(a=>a.swap&&!a.revival&&s.pokemon[a.swap-1].species.id===send));
      if(entry)return entry;
    }`);
source=replace(source,'    const base=baseline(s,teams[i],level,options);\n',`    if(tuning.never){
      // Ablation: this side may not use the listed moves at all.
      const kept=options.filter(p=>p.every(x=>!tuning.never.includes(x.id)));
      if(kept.length)options.splice(0,options.length,...kept);
      if(options.length===1)return options[0];
    }
    if(level==='script'){
      const cmds=script(s,teams[i]);
      const bare=v=>v.replace(' terastallize','');
      const fit=options.filter(p=>p.every((x,j)=>!cmds[j]||(cmds[j].endsWith('terastallize')?x.cmd===cmds[j]:x.cmd===cmds[j]||!x.tera&&bare(x.cmd)===cmds[j])));
      level='expert';
      if(cmds.some(Boolean)&&fit.length){
        if(fit.length===1)return fit[0];
        const base=baseline(s,teams[i],level,fit);
        return s.requestState==='move'?search(s,base,fit,teams[i],teams[1-i]):base;
      }
    }
    const base=baseline(s,teams[i],level,options);
`);
source=replace(source,'    return [...out.values()].slice(0,11);',`    if(tuning.wide){
      // One order per status move, target and ally-directed attack, with the
      // best-ranked partner order.
      const seen=new Set();
      for(const i of [0,1])for(const a of new Set(options.map(p=>p[i]))){
        if(a.pass||a.swap||a.tera||!a.id)continue;
        const m=Dex.moves.get(a.id);
        if(m.category!=='Status'&&a.target>=0)continue;
        const key=i+a.cmd;
        if(seen.has(key))continue;
        seen.add(key);
        add(sorted.find(v=>v.p[i]===a)?.p);
      }
      return [...out.values()].slice(0,11+tuning.wide);
    }
    return [...out.values()].slice(0,11);`);
source=replace(source,'    const speed=t=>Math.max(0,',`    if(tuning.order){
      // Share of match-ups, bench included, in which this side moves first
      // under the current field. Makes a well-timed Trick Room visible.
      const tr=s.battle.field.getPseudoWeather('trickroom');
      // The simulator already stores inverted speeds under Trick Room.
      const pace=p=>p.isActive?(tr?1808-p.speed:p.speed):p.storedStats.spe*(p.side.sideConditions.tailwind?2:1);
      let sum=0,n=0;
      for(const p of s.pokemon)if(p.hp)for(const q of s.foe.pokemon)if(q.hp){
        const w=(p.isActive?2:1)*(q.isActive?2:1);
        sum+=w*Math.sign(pace(p)-pace(q))*(tr?-1:1);n+=w;
      }
      if(n)value+=tuning.order*sum/n;
    }
    const speed=t=>Math.max(0,`);
// p.speed is already inverted under Trick Room, so docs/game.js counts the
// side that profits from it as the slower one. tuning.fix removes the flip.
source=replace(source,"(s.battle.field.getPseudoWeather('trickroom')?-.14:.14)","(!tuning.fix&&s.battle.field.getPseudoWeather('trickroom')?-.14:.14)");
source=replace(source,'function createArena(core,options={}) {','function createArena(core,options={}) {\n  const tuning=options;');
source=replace(source,'return {start,custom,','return {baseline,candidates,utility,script,search,active,start,custom,');
function create(options={}){
  const m=new Module(file+'#tactics');
  m.paths=module.paths;
  m._compile(source,file+'#tactics');
  return m.exports(core,options);
}
module.exports={create,core,source};
