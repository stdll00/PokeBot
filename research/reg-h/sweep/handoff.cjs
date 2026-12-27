'use strict';
// New lead pairs only. No game results are read when generating the catalog.
const fs=require('node:fs');
const path=require('node:path');
const {Dex}=require('@pkmn/sim');
const {history,snapshots,snapshot}=require('./history.cjs');
const {loadCSV,csv}=require('./stats.cjs');
const {make,pack,paste}=require('./catalog.cjs');
const {lineup}=require('./loadouts.cjs');
const {pilot}=require('./tune.cjs');
const {attack,hasMove}=require('./attack.cjs');
const {reserve,swap,endgame,noSpread}=require('./policy.cjs');
const {play}=require('./play.cjs');
const {counter,active}=require('./counter.cjs');
const {observer,witness,test}=require('./witness.cjs');
const {flag}=require('./events.cjs');
const {experiment}=require('./trial.cjs');


const sources=new Map(fs.readFileSync(__dirname+'/handoff-sets.txt','utf8').trim().split(/\r?\n/)
  .filter(l=>!l.startsWith('#')).map(l=>{const [name,...data]=l.split('|');return [name,data];}));
// Ability, boosted moves, berry, fallback ability, standard tera/item/moves.
const recipients={
  Hawlucha:['Unburden','acrobatics,closecombat,rockslide,ironhead','Liechi Berry','Limber','Flying','White Herb',
    'acrobatics,closecombat,rockslide,ironhead'],
  Sneasler:['Unburden','acrobatics,closecombat,direclaw,throatchop','Liechi Berry','Poison Touch','Flying','White Herb',
    'acrobatics,closecombat,direclaw,throatchop'],
  Sceptile:['Unburden','leafstorm,dragonpulse,focusblast,energyball','Petaya Berry','Overgrow','Grass','Life Orb',
    'leafstorm,dragonpulse,focusblast,energyball'],
  Drifblim:['Unburden','storedpower,shadowball,thunderbolt,airslash','Petaya Berry','Aftermath','Ghost','Life Orb',
    'shadowball,thunderbolt,airslash,psychic'],
  Espathra:['Speed Boost','storedpower,luminacrash,dazzlinggleam,shadowball','Salac Berry','Frisk','Psychic','Life Orb',
    'luminacrash,dazzlinggleam,shadowball,energyball'],
  'Raichu-Alola':['Surge Surfer','storedpower,thunderbolt,grassknot,psychic','Salac Berry','','Electric','Life Orb',
    'psychic,thunderbolt,grassknot,voltswitch'],
  Polteageist:['Weak Armor','storedpower,shadowball,gigadrain,terablast','Petaya Berry','Cursed Body','Ghost','Focus Sash',
    'storedpower,shadowball,gigadrain,shellsmash'],
  Exeggutor:['Chlorophyll','storedpower,leafstorm,sludgebomb,psychic','Salac Berry','Harvest','Grass','Life Orb',
    'psychic,leafstorm,sludgebomb,gigadrain'],
  Grafaiai:['Unburden','acrobatics,gunkshot,knockoff,lowkick','Liechi Berry','Poison Touch','Poison','Life Orb',
    'gunkshot,knockoff,lowkick,poisonjab'],
};
const proposed=[
  ['Drifblim','vacuumwave','Ceruledge'],
  ['Drifblim','brickbreak','Noivern Gengar Dusknoir Oranguru'],
  ['Drifblim','lowkick','Decidueye Sableye'],
  ['Drifblim','fling','Sneasel-Hisui Mienshao Infernape Froslass Grafaiai Gengar Gardevoir'],
  ['Drifblim','iceshard','Dewgong'],
  ['Drifblim','shadowsneak','Mismagius Misdreavus'],
  ['Hawlucha','fling','Mienshao Infernape Sneasel-Hisui Grafaiai Gengar Froslass'],
  ['Hawlucha','shadowsneak','Spiritomb Mismagius Misdreavus'],
  ['Hawlucha','iceshard','Sandslash-Alola Froslass'],
  ['Hawlucha','aquajet','Crawdaunt Masquerain'],
  ['Sceptile','iceshard','Cryogonal Sandslash-Alola Froslass'],
  ['Sceptile','shadowsneak','Spiritomb Mismagius'],
  ['Sceptile','fling','Sneasel-Hisui Pachirisu Mienshao Infernape Grafaiai'],
  ['Sneasler','fling','Sneasel-Hisui Mienshao Infernape'],
  ['Sneasler','shadowsneak','Mismagius Misdreavus'],
  ['Grafaiai','fling','Illumise Sneasel-Hisui'],
  ['Grafaiai','iceshard','Dewgong'],['Grafaiai','aquajet','Crawdaunt'],
  ['Espathra','fling','Sneasel-Hisui Infernape Mienshao Weavile Gengar'],
  ['Espathra','iceshard','Sandslash-Alola'],
  ['Espathra','shadowsneak','Mismagius Misdreavus'],
  ['Raichu-Alola','fling','Illumise Golduck Sneasel-Hisui'],
  ['Raichu-Alola','shadowsneak','Dusknoir'],['Raichu-Alola','iceshard','Cryogonal Dewgong'],
  ['Raichu-Alola','aquajet','Crawdaunt'],
  ['Polteageist','fling','Sneasel-Hisui Pikachu Gothorita'],
  ['Exeggutor','fling','Sneasel-Hisui Gothorita Golurk'],
];
const forms={fling:'Psychic',shadowsneak:'Psychic',iceshard:'Grass',aquajet:'Ground',
  lowkick:'Normal',brickbreak:'Normal',vacuumwave:'Normal'};
function catalog(dir){
  const months=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const key=(a,b)=>[a,b].sort().join('/');
  const known=new Set(['../oddities/candidates','extensions','chains','unlisted','spread','relay','blast']
    .flatMap(name=>loadCSV(path.join(__dirname,name+'.csv')).map(r=>key(r.left,r.right))));
  const rows=[];
  for(const [right,trigger,pool] of proposed)for(const left of pool.split(' ')){
    const h=history(left,right,months);
    if(known.has(key(left,right))||h.band==='familiar')continue;
    known.add(key(left,right));
    const type=forms[trigger],bench=type==='Normal'?'rain':'copy';
    rows.push({id:'J'+String(rows.length+1).padStart(3,'0'),trigger,type,bench,...h});
  }
  return rows;
}
const list=()=>loadCSV(__dirname+'/handoff.csv');
function team(row){
  const {left,right,type,trigger,bench}=row;
  const [ability,profile,moves,alt]=sources.get(left);
  const [skill,attacks,berry,other,ordinary,regularItem,standard]=recipients[right];
  const burst=bench==='rain',throwing=trigger==='fling';
  const physical=burst||berry==='Liechi Berry';
  const donor=make(left,throwing?berry:'Covert Cloak',ability,Dex.species.get(left).types[0],profile,trigger+','+moves,
    throwing?{}:trigger==='vacuumwave'?{spa:0}:{atk:0});
  const fast=Dex.moves.get(trigger).priority>0;
  const stats=physical?(fast?'offense':'adamant'):(fast?'special':'modest');
  const recipient=make(right,'Weakness Policy',skill,type,stats,burst?'explosion,acrobatics,knockoff,facade':attacks);
  const back=burst?[
    make('Basculegion','Mystic Water','Swift Swim','Ghost','offense','lastrespects,wavecrash,aquajet,crunch'),
    make('Politoed','Damp Rock','Drizzle','Grass','modest','weatherball,icebeam,perishsong,protect'),
  ]:lineup('copy');
  if(regularItem==='White Herb')back[0].item='Focus Sash';
  const plain=make(left,left==='Pikachu'?'Light Ball':Dex.species.get(left).nfe?'Eviolite':'Covert Cloak',
    ability,donor.teraType,profile,alt+','+moves);
  const normal=make(right,regularItem,skill,ordinary,physical&&!burst?'jolly':'fast',standard);
  const team=[donor,recipient,...back],ordinaryTeam=[plain,normal,...back];
  const modes=['plain','standard','hit'];
  if(moves.includes('psychup'))modes.push('psych');
  if(burst)modes.push('blast','delay','song');
  const build=t=>({team:t,packed:pack(structuredClone(t))});
  const p={...row,...build(team),tera:1,family:'handoff',opening:'once',burst,other,alt:build(ordinaryTeam)};
  return {p,modes};
}
function guide(b,p,m,leads){
  const simple=['standard','plain','solo'].includes(m);
  const s=b.p1;
  const a=pilot(b,p,simple?'plain':'open',leads);
  const [l,r]=leads;
  const first=b.turn===1,paired=leads.every((q,i)=>active(q)&&s.active[i]===q);
  if(first&&!simple){
    // Rank attacks after the expected berry and policy. Unburden doubles
    // speed but does not add a stage to Stored Power.
    const q=Object.create(r);
    q.item='';
    q.boosts={...r.boosts,atk:r.boosts.atk+2,spa:r.boosts.spa+2};
    const stat=({liechiberry:'atk',petayaberry:'spa',salacberry:'spe'})[l.item];
    if(p.trigger==='fling'&&stat)q.boosts[stat]++;
    if(r.hasAbility('weakarmor'))q.boosts.spe+=2;
    a[1]=attack(s,1,noSpread,true,q)+' terastallize';
  }
  if(b.turn===2&&paired&&r.boosts.spa+r.boosts.atk>=2){
    if(m==='psych'&&hasMove(s,0,'psychup'))a[0]='move psychup -2';
    if(m==='cash'&&!l.trapped){
      const bird=reserve(s).find(q=>q.species.id==='flamigo');
      if(bird)a[0]=swap(bird);
    }
  }
  const explode=first&&['blast','solo','song'].includes(m)||b.turn===2&&m==='delay';
  if(explode&&s.active[1]===r&&active(r)&&hasMove(s,1,'explosion'))a[1]='move explosion'+(first?' terastallize':'');
  if(m==='song')endgame(s,a);
  return a;
}
// Bits above the legacy witness events. Attribute the berry and Explosion
// to the named receiver, even if its partner fainted before the move.
const marks={berryBoost:2**46,policyBoom:2**47,dualCopy:2**48};
function measure(game,p,aims){
  let mask=witness(game,p,aims);
  if(!(mask&flag.policy))return mask;
  const receiver='p1b: '+Dex.species.get(p.right).baseSpecies;
  const berry=p.team[0].item;
  const activated=game.log.findIndex(l=>l==='|-enditem|'+receiver+'|Weakness Policy');
  const fling=game.log.findIndex(l=>l.startsWith('|move|p1a: ')&&l.includes('|Fling|'+receiver));
  if(fling>=0&&activated>fling&&game.log.slice(fling+1,activated).some(l=>
    l.startsWith('|-boost|'+receiver+'|')&&l.endsWith('[from] item: '+berry)))mask+=marks.berryBoost;
  if(p.burst&&(mask&flag.boom)&&activated>=0&&game.log.slice(activated+1).some(l=>
    l.startsWith('|move|'+receiver+'|Explosion|')))mask+=marks.policyBoom;
  if(test(mask,'costar')&&test(mask,'psych'))mask+=marks.dualCopy;
  if(mask>=marks.berryBoost&&!(mask&flag.chain))mask+=flag.chain;
  return mask;
}
function entry(row){
  const {p,modes}=team(row);
  function simulate(opp,m,seed,trace=false){
    const plan=m==='standard'?{...p,...p.alt}:p,obs=observer();
    const game=play(plan,opp,m,seed,{trace,blue:guide,red:counter,chosen:obs.chosen});
    return measure(game,plan,obs.aims);
  }
  return {p,modes,simulate};
}
const design={tune:{n:2,series:18},fresh:{n:4,series:19},hard:{n:6,series:20}};
module.exports={catalog,list,team,guide,entry,design,marks,measure};
if(require.main===module){
  const [phase,root,file,shards,id,board,m,k]=process.argv.slice(2);
  if(phase==='catalog')csv(catalog(root),file);
  else if(phase==='check'){
    const errors=new Set();let count=0;
    for(const row of list())try{count+=entry(row).modes.length;}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(list().length,'pairs',count,'policies');
  }else if(phase==='paste')console.log(paste(team(list().find(r=>r.id===root)).p.team));
  else experiment(phase,root+'/'+phase,file,shards,id,board,m,k,list(),entry,design);
}
