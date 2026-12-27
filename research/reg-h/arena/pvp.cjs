'use strict';
// Read public open team sheets. Only aggregates are written to the repository.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {Teams,toID}=require('@pkmn/sim');
const {snapshots,snapshot}=require('../sweep/history.cjs');
const {game}=require('./bench.cjs');
const revision='dc95950317df207d1e2e118ef3dddd051a5d97d7';
const digests={
  2024:'9e0887e571d6a0ba941b6e789a803cbda652381497bff52c97bdd27716bb705e',
  2025:'152043f43338604792d3adabf564ae69e63abe6738c4421ecdc2ea94304753df'
};
const sha=data=>createHash('sha256').update(data).digest('hex');
const months=snapshots.map(([m])=>m);
const sides=['p1','p2'];
const slots=['p1a','p1b','p2a','p2b'];
const pair=names=>[...names].sort().join('/');
const normalize=n=>n.replace(/^(Maushold|Sinistcha|Tatsugiri|Gastrodon|Polteageist|Poltchageist|Dudunsparce)-.+$/,'$1');
function logs(dir,year,download){
  const file=path.join(dir,year+'.json');
  if(download&&!fs.existsSync(file)){
    const url='https://huggingface.co/datasets/cameronangliss/vgc-battle-logs-sv/resolve/'+revision+'/logs_gen9vgc'+year+'regh.json';
    execFileSync('curl',['-fsSL','--retry','2','-o',file,url]);
  }
  const buf=fs.readFileSync(file);
  if(sha(buf)!==digests[year])throw Error('Unexpected replay archive for '+year);
  return JSON.parse(buf);
}
// The first switch phase ends before moves. Never infer a command from a
// replacement after a KO, U-turn, Red Card, etc. or from an unexecuted move.
function turnOne(lines){
  const actions=['','','',''],tera=[-1,-1];
  let switches=true;
  for(const line of lines){
    const [,event,who,arg]=line.split('|');
    if(['upkeep','turn','win'].includes(event))break;
    const pos=slots.indexOf(who?.slice(0,3));
    if(['move','cant','-terastallize'].includes(event))switches=false;
    if(pos<0)continue;
    if(event==='-terastallize')tera[Math.floor(pos/2)]=pos%2;
    if(event==='switch'&&switches)actions[pos]='switch';
    if(event==='move'&&!actions[pos])actions[pos]=toID(arg);
  }
  return sides.map((_,i)=>({moves:actions.slice(2*i,2*i+2),tera:tera[i]}));
}
function parse(log){
  const start=log.indexOf('\n|turn|1\n');
  if(start<0||!log.includes('\n|turn|2\n'))return;
  const head=log.slice(0,start), preview=[],leads=[],players=[];
  for(const p of sides){
    const name=head.match(new RegExp('^\\|player\\|'+p+'\\|([^|]+)','m'))?.[1];
    const sheet=head.match(new RegExp('^\\|showteam\\|'+p+'\\|(.+)','m'))?.[1];
    if(!name||!sheet)return;
    const sets=Teams.unpack(sheet);
    if(sets?.length!==6||sets.some(s=>s.ability==='Illusion'))return;
    const order=['a','b'].map(key=>head.match(new RegExp('^\\|switch\\|'+p+key+': [^|]+\\|([^,|]+)','m'))?.[1]);
    if(!order.every(Boolean))return;
    const opening=order.map(n=>sets.find(s=>normalize(s.species)===normalize(n)));
    if(opening.includes(undefined)||opening[0]===opening[1])return;
    players.push(toID(name));
    leads.push(order.map(normalize));
    preview.push([...opening,...sets.filter(s=>!opening.includes(s))]);
  }
  const winner=players.indexOf(toID(log.match(/^\|win\|([^\n]+)/m)?.[1]));
  if(winner<0||players[0]===players[1])return;
  const first=log.slice(start+9,log.indexOf('\n|turn|2\n'));
  const observed=turnOne(first.split('\n'));
  const allyBeat=sides.map(p=>['a','b'].some((k,i)=>
    new RegExp('^\\|move\\|'+p+k+': [^|]+\\|Beat Up\\|'+p+'ba'[i]+':','m').test(first)));
  return {leads,preview,observed,winner,allyBeat,rated:head.includes('\n|rated|')};
}
// No private spreads or bench choices in OTS. Estimate using the most
// common published spread and first two remaining species in sheet order.
const spreads=new WeakMap();
function build(sets,stats){
  return {packed:Teams.pack(sets.slice(0,4).map(s=>{
    const dist=stats[normalize(s.species)]?.spreads;
    if(dist&&!spreads.has(dist))spreads.set(dist,Object.entries(dist).sort((a,b)=>b[1]-a[1])[0]?.[0]);
    const [nature,spread]=(spreads.get(dist)||'Serious:0/0/0/0/0/0').split(':');
    const values=spread.split('/').map(Number);
    const evs=Object.fromEntries(['hp','atk','def','spa','spd','spe'].map((k,i)=>[k,values[i]]));
    return {...s,name:s.species,evs,nature,level:50};
  }))};
}
function prepare(dir,download){
  fs.mkdirSync(dir,{recursive:true});
  const stats=Object.fromEntries(months.map(m=>[m,snapshot(dir,m,download)]));
  const data=[];
  for(const year of Object.keys(digests)){
    for(const [id,[time,log]] of Object.entries(logs(dir,year,download))){
      const month=new Date(time*1000).toISOString().slice(0,7).replace('-','');
      if(!stats[month])continue;
      const row=parse(log);
      if(!row)continue;
      const {preview,...rest}=row;
      data.push({...rest,month,key:sha(id),teams:preview.map(s=>build(s,stats[month])),
        species:preview.map(team=>team.map(s=>normalize(s.species)))});
    }
  }
  data.sort((a,b)=>a.key<b.key?-1:1);
  fs.writeFileSync(path.join(dir,'observed.json'),JSON.stringify(data));
  for(const m of months){
    const rows=data.filter(r=>r.month===m);
    console.log(m,rows.length,rows.filter(r=>r.rated).length);
  }
}
const readData=dir=>JSON.parse(fs.readFileSync(path.join(dir,'observed.json')));
function predict({teams},index,level){
  const b=game.start(teams,[554,9,88,index]);
  try{
    if(b.turn===0&&b.requestState==='switch')return null; // e.g. Eject Pack before commands
    if(b.turn!==1||b.requestState!=='move')throw Error('Unexpected opening '+index);
    const decide=()=>teams.map((_,i)=>game.decide(b,i,teams,level));
    const plans=decide();
    const choices=plans.map(row=>({moves:row.map(a=>a.swap?'switch':a.id||''),tera:row.findIndex(a=>a.tera)}));
    game.resolve(b,plans);
    for(let n=0;!b.ended&&b.turn===1;n++){
      if(n>12||b.requestState!=='switch')throw Error('Unexpected first turn');
      game.resolve(b,decide());
    }
    return {choices,observed:turnOne(b.log.slice(b.log.indexOf('|turn|1')+1))};
  }finally{b.destroy();}
}
function run(dir,shard,shards){
  if(!Number.isInteger(shards)||!Number.isInteger(shard)||shards<=shard||shard<0)throw Error('Invalid shard');
  const data=readData(dir);
  const sample=months.flatMap(m=>data.filter(r=>r.month===m).slice(0,400));
  if(sample.length!==2000)throw Error('Short sample');
  const out=[];
  for(let n=shard;n<sample.length;n+=shards){
    const r=sample[n];
    const normal=predict(r,n,'normal'),expert=predict(r,n,'expert');
    out.push({n,month:r.month,human:r.observed,normal,expert});
    if(out.length%100===0)console.log(shard,out.length);
  }
  fs.writeFileSync(path.join(dir,'actions-'+shard+'.json'),JSON.stringify(out));
}
module.exports={readData,months,sides,turnOne,parse,normalize,pair,build,predict};
if(require.main===module){
  const [task,dir,index='0',count='1']=process.argv.slice(2);
  if(task==='prepare')prepare(dir,index==='--download');
  else if(task==='run')run(dir,+index,+count);
  else throw Error('Expected prepare or run');
}
