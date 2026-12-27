'use strict';
const path=require('node:path');
const {readCSV}=require('../champions/usage.cjs');
const sv='../reg-h/sweep/', md='../champions/';
const csv=(folder,stem)=>readCSV(path.join(__dirname,folder,stem+'.csv'));
const svLib={U:'unlisted',B:'blast',R:'relay'};
const mdLib={C:'tea',V:'teams',X:'sushi',Y:'encore',H:'inherit'};
const byId=rows=>new Map(rows.map(p=>[p.id,p]));
const ordered=(p,team)=>[...p.order||'1234'].map(n=>team[n-1]);
function teams() {
  const entries=new Map();
  const trial=require(sv+'trial.cjs');
  for(const r of trial.list()) {
    const {p}=trial.entry(r);
    entries.set(r.id,{sets:ordered(p,p.team),trigger:p.trigger,tera:p.tera});
  }
  for(const [family,file] of Object.entries(svLib)){
    const lib=require(sv+file+'.cjs');
    const modes=byId(csv(sv,file+'-results'));
    for(const row of lib.list()){
      const p=lib.team(row);
      const team=family==='B'&&modes.get(row.id).mode==='sitrus'?p.berry.team:p.team;
      entries.set(row.id,{sets:ordered(p,team),trigger:p.trigger,tera:p.room?2:p.tera});
    }
  }
  const pivot=require(sv+'pivot.cjs');
  for(const row of pivot.list()){
    const p=pivot.build(row);
    entries.set(row.id,{sets:p.team,trigger:p.trigger,tera:p.tera,both:row.both});
  }
  const handoff=require(sv+'handoff.cjs');
  for(const row of handoff.list()){
    const {p}=handoff.team(row);
    entries.set(row.id,{sets:ordered(p,p.team),trigger:p.trigger,tera:p.tera,both:row.both,burst:p.burst});
  }
  for(const [family,file] of Object.entries(mdLib)){
    const lib=require(md+file+'.cjs');
    const modes=byId(csv(md,family==='V'?'results':file+'-results'));
    const history=csv(md,family==='V'?'pairs':file+'-history');
    for(const row of lib.list()){
      const p=lib.configure(row,modes.get(row.id).mode);
      const slots=[...p.order.slice(0,2)].sort().join('');
      const h=history.find(r=>r.id===row.id&&r.equipped==='1'&&r.slots===slots);
      if(!h)throw Error('Missing usage '+row.id);
      const {band,peak,both}=h;
      entries.set(row.id,{sets:ordered(p,p.team),trigger:p.trigger,md:true,band,peak,both});
    }
  }
  return entries;
}
module.exports={sv,md,csv,teams,byId};
if(require.main===module)console.log(JSON.stringify([...teams()]));
