'use strict';
// New pair search. The role list and eligible move sources are fixed here,
// independently of the wins on these opponents.
const fs=require('node:fs');
const {Dex}=require('@pkmn/sim');
const {make,pack,paste}=require('./catalog.cjs');
const {history,snapshots,snapshot}=require('./history.cjs');
const {lineup}=require('./loadouts.cjs');
const {loadCSV,csv}=require('./stats.cjs');
const {pilot}=require('./tune.cjs');
const {play}=require('./play.cjs');
const {counter}=require('./counter.cjs');
const {experiment}=require('./trial.cjs');
const {observer,witness}=require('./witness.cjs');
const sources=new Map(fs.readFileSync(__dirname+'/unlisted-sets.txt','utf8').trim().split(/\r?\n/)
  .filter(l=>l&&!l.startsWith('#')).map(l=>l.split('|')).map(([name,...details])=>[name,details]));
const roles={
  fling:['Dudunsparce','Polteageist','Mandibuzz','Mudsdale','Bellibolt','Armarouge'],
  shadowsneak:['Dudunsparce','Polteageist','Armarouge'],pinmissile:['Dudunsparce','Polteageist'],
  bulldoze:['Bellibolt'],rockblast:['Mudsdale','Polteageist','Palossand'],iceshard:['Polteageist'],
  machpunch:['Dudunsparce'],aquajet:['Polteageist'],bulletseed:['Polteageist','Dudunsparce'],
};
const idea={
  Dudunsparce:['Rattled','special','storedpower,hypervoice,earthpower,flamethrower','Throat Spray','Serene Grace',
    'Normal','special','hypervoice,earthpower,icebeam,flamethrower'],
  Polteageist:['Weak Armor','special','storedpower,shadowball,gigadrain,terablast','Focus Sash','Weak Armor',
    'Ghost','fast','storedpower,shadowball,gigadrain,shellsmash'],
  Armarouge:['Weak Armor','special','storedpower,armorcannon,heatwave,aurasphere','Life Orb','Flash Fire',
    'Fire','special','heatwave,armorcannon,psychic,aurasphere'],
  Mandibuzz:['Weak Armor','offense','bravebird,knockoff,terablast,uTurn','Sitrus Berry','Overcoat',
    'Dark','offense','bravebird,knockoff,foulplay,uturn'],
  Mudsdale:['Stamina','adamant','bodypress,highhorsepower,rockslide,heavyslam','Assault Vest','Stamina',
    'Ground','adamant','bodypress,highhorsepower,rockslide,heavyslam'],
  Bellibolt:['Electromorphosis','modest','thunderbolt,muddywater,weatherball,terablast','Assault Vest','Electromorphosis',
    'Electric','modest','thunderbolt,muddywater,weatherball,acidSpray'],
  Palossand:['Water Compaction','modest','earthpower,shadowball,terablast,gigadrain','Life Orb','Water Compaction',
    'Ground','modest','earthpower,shadowball,sludgebomb,gigadrain'],
};
const types={fling:'Psychic',shadowsneak:'Psychic',pinmissile:'Psychic',bulldoze:'Electric',rockblast:'Fire',
  iceshard:'Grass',machpunch:'Normal',aquajet:'Ground',bulletseed:'Water'};
const supplemental={
  fling:{Dudunsparce:'Hypno Hitmonlee Hitmonchan Plusle Banette Samurott Dedenne Komala Toxtricity-Low-Key Morpeko Klawf',
    Polteageist:'Plusle Minun Zangoose Samurott Toxtricity-Low-Key Klawf',
    Armarouge:'Plusle Minun Zangoose'},
  pinmissile:{Dudunsparce:'Jolteon Qwilfish Heracross Chesnaught'},
  shadowsneak:{Dudunsparce:'Gardevoir Mismagius Banette Decidueye-Hisui Houndstone'},
};
const many=trigger=>['pinmissile','bulletseed','rockblast'].includes(trigger);
function catalog(dir) {
  const historyData=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const old=new Set(['../oddities/candidates','extensions','chains','spread','relay','blast'].flatMap(f=>
    loadCSV(__dirname+'/'+f+'.csv').map(r=>r.left+'/'+r.right)));
  const out=[];
  for(const [left] of sources){
    const mon=Dex.species.get(left);
    const learns=Dex.species.getFullLearnset(mon.id);
    for(const [trigger,targets] of Object.entries(roles)) {
      if(!learns.some(d=>d.learnset[trigger]?.some(k=>k.startsWith('9'))))continue;
      for(const right of targets){
        if(old.has(left+'/'+right))continue;
        const h=history(left,right,historyData);
        const added=supplemental[trigger]?.[right]?.split(' ').includes(left);
        if(h.band==='familiar'||h.band!=='unlisted'&&!added)continue;
        const benches=['copy','grass'];
        if(h.band==='unlisted'&&['Dudunsparce','Polteageist'].includes(right))benches.push('armor');
        for(const bench of benches) {
          out.push({id:'U'+String(out.length+1).padStart(3,'0'),family:'unlisted',trigger,bench,
            type:types[trigger],...h});
        }
      }
    }
  }
  return out;
}
const list=()=>loadCSV(__dirname+'/unlisted.csv');
function team(row) {
  const {left,right,trigger,bench,type}=row;
  const [ability,profile,attacks,alt]=sources.get(left);
  const target=idea[right],base=Dex.species.get(left).types[0];
  const item=trigger==='fling'?'Salac Berry':many(trigger)&&ability!=='Skill Link'?'Loaded Dice':'Covert Cloak';
  const weaken=many(trigger)||trigger==='shadowsneak'||trigger==='aquajet'||trigger==='machpunch'||trigger==='iceshard';
  // For multi-hit openers avoid even a neutral 31 Attack IV on a physical lead.
  const scoring=weaken&&['jolly','offense'].includes(profile)?'chill':profile;
  const a=make(left,item,ability,base,scoring,trigger+','+attacks,weaken?{atk:0}:{});
  const b=make(right,'Weakness Policy',target[0],type,target[1],target[2]);
  const board=[a,b,...lineup(bench)];
  const standard=[make(left,'Covert Cloak',ability,base,profile,alt+','+attacks),make(right,...target.slice(3)),
    ...lineup(bench)];
  for(const sets of [board,standard]) {
    const items=new Set();
    for(const i of [2,3,1,0]){
      const q=sets[i];
      if(items.has(q.item))q.item=['Focus Sash','Lum Berry','Sitrus Berry','Life Orb'].find(k=>!items.has(k));
      items.add(q.item);
    }
  }
  const modes=['plain','standard','open','select'];
  if(trigger!=='fling')modes.push('repeat');
  return {...row,team:board,packed:pack(structuredClone(board)),modes,tera:1,opening:'once',
    alt:{team:standard,packed:pack(structuredClone(standard)),tera:1}};
}
function simulate(p,opponent,mode,seed,trace=false) {
  const plan=mode==='standard'?{...p,...p.alt}:p,obs=observer();
  const game=play(plan,opponent,mode,seed,{blue:pilot,red:counter,trace,chosen:obs.chosen});
  return witness(game,plan,obs.aims);
}
function entry(row){const p=team(row);return {p,modes:p.modes,simulate:(...args)=>simulate(p,...args)};}
function sets(){return list().flatMap(r=>{const p=team(r);return p.team.concat(p.alt.team);});}
function validate(rows){
  const errors=new Set();
  for(const r of rows)try{team(r);}catch(e){errors.add(r.left+' '+e.message);}
  if(errors.size)throw Error([...errors].join('\n'));
}
module.exports={sources,catalog,list,team,entry,simulate,sets};
if(require.main===module){
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if(dir==='catalog'){const specs=catalog(shard);validate(specs);csv(specs,shards);}
  else if(dir==='paste'){const p=team(list().find(r=>r.id===shard));console.log(paste(shards==='standard'?p.alt.team:p.team));}
  else if(dir==='check'){validate(list());console.log(list().length,'plans');}
  else experiment('tune',dir,shard,shards,ids,board,mode,rep,list(),entry,{tune:{series:12,n:2}});
}
