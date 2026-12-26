'use strict';
// Teammate tables can split Mega and base species. Do not add conditional
// frequencies across forms. Keep every direction in a separate column.
const {dex}=require('./rules.cjs');
const {months,history,csv}=require('./usage.cjs');
function form(s) {
  // TeamValidator gives Battle Bond a simulation-only alias.
  if(s.species==='Greninja-Bond')return 'Greninja';
  const stone=dex.items.get(s.item).megaStone;
  return stone?.[s.species]||s.species;
}
function pairs(id,team,source) {
  const out=[];
  for(const [i,left] of team.entries())for(const [j,right] of team.entries()) {
    if(j<=i)continue;
    const a=form(left),b=form(right);
    const names=(s,equipped)=>new Set([equipped,s.species==='Greninja-Bond'?'Greninja':s.species]);
    for(const x of names(left,a)) for(const y of names(right,b)) {
      out.push({id,slots:String(i+1)+String(j+1),equipped:+(x===a&&y===b),...history(source,x,y)});
    }
  }
  return out;
}
function catalog(dir,plans,get) {
  const source=months(dir);
  return plans.flatMap(p=>pairs(p.id,get(p).team,source));
}
module.exports={form,pairs,catalog};
if(require.main===module) {
  const [dir,file]=process.argv.slice(2);
  const {list,configure}=require('./teams.cjs');
  csv(catalog(dir,list(),p=>configure(p,p.selected)),file);
}
