'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {game,core}=require('./bench.cjs');
const {readData,months,normalize}=require('./pvp.cjs');
const {run,observe}=require('./stack-play.cjs');
const {build,candidates,mirrorIds}=require('./relay.cjs');
const phases={screen:candidates(),mirror:mirrorIds,check:[
  'instruct-turtle','cream-turtle','paint-tea','cream-seal','cream-jet','cat-squid',
  'instruct-soul','steal-mirror','cream-fire','cream-cloak','paint-rock'
],fresh:['gift-turtle','sage-turtle','armor-turtle','ring-turtle','cream-seal','cream-fire'],
  holdout:['sage-turtle','ring-turtle','instruct-turtle','instruct-soul'],
  expert:['gift-turtle','sage-turtle','armor-turtle','ring-turtle','cream-seal','cream-fire']};
function modesFor(id,phase){
  if(phase==='screen')return ['full'];
  if(phase==='mirror')return ['full','solo'];
  if(phase==='check'){
    if(id==='steal-mirror')return ['full','ally'];
    if(id.startsWith('instruct-'))return ['full','solo','scrappy','inner'];
    return ['full','solo','scrappy'];
  }
  if(phase==='fresh'){
    if(id==='gift-turtle')return ['full','telepathy','scrappy','repeat','plain'];
    if(id==='sage-turtle')return ['full','solo','telepathy','plain'];
    if(id==='cream-seal')return ['full','solo','scrappy'];
    return ['full','solo'];
  }
  if(phase==='holdout'){
    if(id.startsWith('instruct-'))return ['full','solo','telepathy','scrappy'];
    return id==='sage-turtle'?['full','solo','telepathy','plain']:['full','solo','plain'];
  }
  if(phase==='expert')return ['full',id==='gift-turtle'?'telepathy':'solo'];
  throw Error(phase);
}
function record(b,us,ace){
  let psych=0;
  const stack=observe(b,us,ace,(source,ranks)=>{
    if(b.turn===1&&source==='[from] move: Psych Up')psych=ranks;
  });
  return ()=>{
    const {copy,spread,copyTurn}=stack();
    const first=b.log.slice(b.log.indexOf('|turn|1'),b.log.includes('|turn|2')?b.log.indexOf('|turn|2'):undefined);
    const actions=first.filter(l=>l.startsWith('|move|'+us.id+'b: '+ace.name+'|')).map(l=>l.split('|')[3]);
    const flag=(event,part)=>+first.some(l=>l.startsWith('|'+event+'|'+us.id)&&l.includes('|'+part));
    return {copy,spread,copyTurn,psych,repeat:+(actions.length>=2&&actions[0]===actions[1]),
      pass:flag('-activate','ability: Symbiosis|'),spray:flag('-enditem','Throat Spray'),
      herb:flag('-enditem','Mirror Herb'),steal:flag('-ability','Opportunist|boost')};
  };
}
// Draw another 100 teams/month without reusing a battle or a quartet,
// even if the opponent leads in a different order or uses a different form.
function sample(dir){
  const original=JSON.parse(fs.readFileSync(path.join(dir,'stack-field.json')));
  const keyOf=packed=>core.Teams.unpack(packed).map(p=>normalize(p.species)).sort().join('/');
  const used=new Set(original.map(r=>keyOf(r.packed)));
  const keys=new Set(original.map(r=>r.key)),field=[];
  const validator=core.TeamValidator.get(game.formatid);
  const logs=readData(dir);
  for(const month of months){
    let count=0;
    for(const r of logs.filter(r=>r.month===month).slice(400)){
      if(keys.has(r.key))continue;
      const side=parseInt(r.key.at(-1),16)%2;
      const packed=r.teams[side].packed;
      const species=keyOf(packed);
      if(used.has(species)||validator.validateTeam(core.Teams.unpack(packed)))continue;
      used.add(species);
      keys.add(r.key);
      const id='H'+month+'-'+String(++count).padStart(3,'0');
      field.push({phase:'holdout',id,key:r.key,side,packed});
      if(count===100)break;
    }
    if(count!==100)throw Error('Insufficient opponents for '+month);
  }
  fs.writeFileSync(path.join(dir,'relay-field.json'),JSON.stringify(field));
}
const pool=phase=>phase==='mirror'?'screen':phase;
module.exports={phases,modesFor,record,pool};
if(require.main===module){
  const [phase,dir,shard='0',shards='1']=process.argv.slice(2);
  if(phase==='sample')sample(dir);
  else run(phase,dir,phases[phase],+shard,+shards,{build,modesFor,observe:record,prefix:'relay',pool:pool(phase),
    fieldFile:phase==='holdout'?'relay-field.json':undefined});
}
