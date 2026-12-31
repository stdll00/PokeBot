'use strict';
// Every stage of the study, with the seeds that were used.
//   node study.cjs <stage> <stats dir> <output dir>
// The stats dir holds the monthly statistics, saved by
// `node ../../sweep/history.cjs <dir> --download`. Battle logs are not needed.
const fs=require('node:fs');
const path=require('node:path');
const {run,load,table}=require('./run.cjs');
const {fixed}=require('./field.cjs');
const {roster}=require('../bench.cjs');
const {core}=require('./engine.cjs');
const gimmicks=require('./plans.cjs');
const rooms=require('./rooms.cjs');
// full: fixes the Trick Room sign, lets status moves reach the search and
// counts how many match-ups move first. The opponent stays the site's AI.
const full={fix:1,wide:14,order:.6};
const site=id=>({id:'ref-'+id,team:roster.find(t=>t.id===id),level:/^(SB|RL|K0)/.test(id)?'combo':'expert'});
const gimmick=p=>({id:p.id,team:gimmicks.team(p),level:'script'});
const plain=p=>({id:p.id+'/plain',team:{...gimmicks.team(p),script:undefined},level:'expert'});
const team=id=>rooms.build(id);
const played=(id,tuning=full,name='')=>({id:id+name,team:team(id),level:'expert',tuning});
const expert=id=>({id:id+'/expert',team:team(id),level:'expert'});
const first=(id,partner='',name='/T1')=>({id:id+name,team:{...team(id),script:[{do:['move trickroom',partner]}]},level:'script'});
const never=(id,move,name)=>played(id,{...full,never:[move]},name);
const versusFull=a=>({...a,id:a.id+'/foefix',foe:full});
const shortlist='DC-pult,SE-rilla-hawl,SW-gambit,ST-dnite,SW-dnite2,SW-hawl,SL-lilli,BD-azu,SE-rilla,WB-spout,ST-sushi3,ST-azu,SL-viv-chomp,SL-bre,SL-smear,FM-gold,PP-esp,CT-arch,WB-turtle-scarf,ST-sushi2,DC-king-pel,SW-chomp,IN-moon,FM-volc,WB-skewda'.split(',');
// First turns that the playouts of probe.cjs rated above the expert's choice.
const openings={trap:[['imprison','trickroom'],['trickroom','protect'],['','trickroom']],room:[['trickroom','protect'],['trickroom','']],
  psychic:[['followme','trickroom'],['followme','']],guard:[['trickroom','followme']],powder:[['ragepowder','quiverdance'],['spore foe','quiverdance'],['spore foe','']],
  burn:[['tailwind','']],snow:[['auroraveil','']],thorn:[['spore foe','']],sun:[['sleeppowder foe','protect'],['sleeppowder foe','']]};
const opened=Object.entries(openings).flatMap(([id,list])=>{
  const t=fixed.find(x=>x.id===id),leads=core.Teams.unpack(t.packed).slice(0,2).map(s=>core.toID(s.species||s.name));
  return [{id,team:t,level:'expert'},...list.map(d=>({id:id+'/'+d.map(x=>x||'-').join('+'),level:'script',
    team:{...t,leads,script:[{do:d.map(x=>x&&'move '+x)}]}}))];
});
const second=Object.keys(rooms.teams).filter(id=>id.startsWith('r2')),third=Object.keys(rooms.teams).filter(id=>id.startsWith('r3')),initial=Object.keys(rooms.teams).filter(id=>!/^r\d/.test(id));
const three=['r2Hat','r2P2','psyLuna'];
const six=['sun','sunMoon','smearMoon','room','psyLuna','oraLuna'];
const main=[...three.flatMap(id=>[played(id),first(id),expert(id)])];
const stages={
  base:[{field:'fixed',rounds:2,series:300},{field:'tune',series:301}].map(o=>({...o,arms:roster.filter(t=>!t.trigger).map(t=>({id:t.id,team:t,level:'expert'}))
    .concat(['SB02','SB06','K001F','RL03','RL02'].map(id=>({...site(id),id})))})),
  screen:[{field:'tune',series:301,count:24,arms:gimmicks.plans.map(gimmick)}],
  shortlist:[{field:'fixed',series:302},{field:'tune',series:301,from:24}].map(o=>({...o,
    arms:gimmicks.plans.filter(p=>shortlist.includes(p.id)).flatMap(p=>[gimmick(p),...(p.script.length?[plain(p)]:[])])})),
  openings:[{field:'tune',series:311,arms:opened}],
  tempo:[{field:'tune',series:311,arms:initial.map(id=>played(id)).concat(['swift','spread','double','command'].map(site))}],
  check:[{field:'check',series:411,arms:[...six.flatMap(id=>[played(id),expert(id)]),...['swift','spread','double'].map(site),
    first('room'),first('psyLuna'),...['room','sunMoon','psyLuna'].map(id=>versusFull(played(id))),versusFull(site('swift')),
    never('room','trickroom','/neverTR'),never('sunMoon','trickroom','/neverTR'),never('psyLuna','trickroom','/neverTR'),
    never('sunMoon','sleeppowder','/neverSleep'),never('psyLuna','followme','/neverFollow')]}],
  variants:[{field:'more',series:511,arms:[...second,'room','sunMoon','psyLuna'].map(id=>played(id)).concat(site('swift'))}],
  partners:[{field:'more',series:511,arms:[...third,'psyLuna'].map(id=>first(id))}],
  final:[{field:'final',series:611,arms:[...main,played('room'),first('room'),...['r2Hat','psyLuna'].map(id=>first(id,'move protect','/T1protect')),
    ...['swift','double','spread','SB06','SB02'].map(site)]}],
  fixed:[{field:'fixed',rounds:4,series:612,arms:[...main,...['swift','double','SB06','SB02'].map(site)]}],
  answer:[{field:'final',series:611,count:200,arms:[...three.flatMap(id=>[played(id),first(id)]),site('swift'),site('double')].map(versusFull)}],
};
async function main_(){
  const [name,dir,out]=process.argv.slice(2);
  if(!stages[name]||!dir||!out)throw Error('Stages: '+Object.keys(stages).join(' '));
  fs.mkdirSync(out,{recursive:true});
  const file=path.join(out,name+'.jsonl');
  for(const s of stages[name])await run({rounds:1,...s,file,dir});
  for(const r of table(load(file)))console.log(r.arm,r.win+'/'+r.n,r.rate+'%');
}
if(require.main===module)main_().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={stages,full};
