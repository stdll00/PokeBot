'use strict';
// Everything a person can choose in the team editor: each Pokémon that is legal
// in Regulation H with its Japanese name, and what was common on it, so that a
// newly picked Pokémon comes with a sensible set.
//
//   node sweep/history.cjs path/to/stats --download
//   node arena/dex.cjs path/to/names path/to/stats
//
// The first folder holds the PokéAPI *_names.csv files listed in
// research/guide/README.md, the second the pkmn/smogon months that
// sweep/history.cjs pins and checks. Writes docs/dex.js. Learnsets are not
// stored here, because the bundled simulator already has them.
const fs=require('node:fs');
const path=require('node:path');
const {Dex,TeamValidator,toID}=require('@pkmn/sim');
const {snapshots,snapshot}=require('../sweep/history.cjs');
const formatid='gen9vgc2024regh';
const suffix={Alola:'アローラ',Galar:'ガラル',Hisui:'ヒスイ',Paldea:'パルデア',F:'♀',
  Heat:'ヒート',Wash:'ウォッシュ',Frost:'フロスト',Fan:'スピン',Mow:'カット',
  'Paldea-Combat':'コンバット','Paldea-Blaze':'ブレイズ','Paldea-Aqua':'ウォーター',
  'Blue-Striped':'青','White-Striped':'白','Pom-Pom':'ぱちぱち',"Pa'u":'ふらふら',Sensu:'まいまい',
  Midnight:'まよなか',Dusk:'たそがれ','Low-Key':'ロー',Bloodmoon:'アカツキ',Blue:'青',Yellow:'黄',White:'白'};
const full={Basculegion:'イダイトウ（♂）',Indeedee:'イエッサン（♂）',Meowstic:'ニャオニクス（♂）',Oinkologne:'パフュートン（♂）',
  Basculin:'バスラオ（赤）',Lycanroc:'ルガルガン（まひる）',Oricorio:'オドリドリ（めらめら）',Toxtricity:'ストリンダー（ハイ）',
  Squawkabilly:'イキリンコ（緑）'};
// Same battle data as the base form, so the editor does not list them twice.
const lookalike=s=>s.baseSpecies==='Pikachu'&&s.forme||['Vivillon-Fancy','Vivillon-Pokeball','Sinistea-Antique',
  'Polteageist-Antique','Poltchageist-Artisan','Sinistcha-Masterpiece','Maushold-Four','Dudunsparce-Three-Segment',
  'Gimmighoul-Roaming','Squawkabilly-Blue','Squawkabilly-White'].includes(s.name);
function tables(dir){
  const read=(file,cells)=>{
    const out={};
    for(const row of fs.readFileSync(path.join(dir,file+'_names.csv'),'utf8').trim().split(/\r?\n/).slice(1)){
      const [n,lang,word]=row.split(',');
      (out[n]??={})[lang]=word;
    }
    return cells(Object.entries(out));
  };
  // Language 1 is Japanese in kana, 9 is English.
  const byNumber=file=>read(file,rows=>new Map(rows.map(([n,x])=>[+n,x[1]])));
  const byEnglish=file=>read(file,rows=>new Map(rows.filter(([,x])=>x[1]&&x[9]).map(([,x])=>[toID(x[9]),x[1]])));
  return {species:byNumber('pokemon_species'),move:byNumber('move'),item:byEnglish('item'),ability:byEnglish('ability'),nature:byEnglish('nature')};
}
// Brought now and then for Fling or by mistake.
const noEffect=['Clover Sweet','Cornerstone Mask','Electirizer','Gold Bottle Cap','Metal Alloy'];
const plain={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
const legal=(s,validator)=>{
  const [move]=Dex.species.getMovePool(s.id);
  return move&&!validator.validateSet({name:s.name,species:s.name,item:'',ability:s.abilities[0],moves:[move],nature:'Hardy',
    evs:{hp:4,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{...plain},level:50,gender:'',teraType:s.types[0]},{});
};
// Sets for Pokémon that the statistics do not list: attacks of its own types
// from its better side, then the strongest others, with Protect.
function guess(s){
  const {atk,spa,spe}=s.baseStats,physical=atk>=spa;
  const value=m=>{
    if(m.category!==(physical?'Physical':'Special')||m.basePower<40)return 0;
    if(m.selfdestruct||m.flags.recharge||m.flags.charge||m.flags.futuremove||['focuspunch','dreameater','belch','lastresort','synchronoise'].includes(m.id))return 0;
    return Math.min(m.basePower,120)*(m.accuracy===true?100:m.accuracy)/100*(s.types.includes(m.type)?1.5:1)*
      ({allAdjacentFoes:1.15,allAdjacent:1.02}[m.target]||1)+(m.priority>0?15:0);
  };
  const ranked=[...Dex.species.getMovePool(s.id)].map(id=>Dex.moves.get(id)).map(m=>[m,value(m)]).filter(x=>x[1])
    .sort((a,b)=>b[1]-a[1]||(a[0].id<b[0].id?-1:1)).map(x=>x[0]);
  const types=new Set(),first=ranked.filter(m=>!types.has(m.type)&&types.add(m.type)).slice(0,3);
  const pool=Dex.species.getMovePool(s.id);
  const moves=[...first,...['protect','fakeout','tailwind','trickroom','willowisp','thunderwave','helpinghand'].filter(id=>pool.has(id)).map(id=>Dex.moves.get(id)),
    ...ranked.filter(m=>!first.includes(m))].slice(0,12);
  // Magikarp and a few others have hardly any attacks.
  if(moves.length<4)moves.push(...[...pool].map(id=>Dex.moves.get(id)).filter(m=>!moves.includes(m)).slice(0,4));
  const nature=spe>=75?(physical?'Jolly':'Timid'):physical?'Adamant':'Modest';
  const main=physical?'0/252/0/0/4/252':'0/0/0/252/4/252',bulky=physical?'252/252/0/0/4/0':'252/0/0/252/4/0';
  return {abilities:Object.values(s.abilities),items:[...(s.nfe?['Eviolite']:[]),'Sitrus Berry','Focus Sash','Leftovers','Life Orb'],
    teras:s.types,spreads:spe>=75?[nature+':'+main,nature+':'+bulky]:[nature+':'+bulky,nature+':'+main],moves:moves.map(m=>m.name)};
}
function build(namesDir,statsDir){
  const words=tables(namesDir),validator=TeamValidator.get(formatid);
  const months=snapshots.map(([m])=>snapshot(statsDir,m));
  const usable=Dex.items.all().filter(i=>i.exists&&!i.isNonstandard&&!i.isPokeball);
  // Sum the months by the number of teams, so that busy months count for more.
  const total=(name,key)=>{
    const sum=new Map();
    for(const month of months){
      const p=month[name];
      if(p)for(const [k,v] of Object.entries(p[key]))sum.set(k,(sum.get(k)||0)+v*p.count);
    }
    return [...sum].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(x=>x[0]);
  };
  const ja={},missing=[],clash=[];
  const put=(name,word)=>{
    if(!word){missing.push(name);return;}
    if(ja[name]&&ja[name]!==word)clash.push(name+' '+ja[name]+' / '+word);
    ja[name]=word;
  };
  const speciesName=s=>full[s.name]||words.species.get(s.num)+(s.forme&&!lookalike(s)?'（'+suffix[s.forme]+'）':'');
  const picked=[];
  for(const s of Dex.species.all()){
    if(!s.exists||s.isNonstandard||s.battleOnly||s.num<=0||!legal(s,validator))continue;
    if(s.forme&&!lookalike(s)&&!suffix[s.forme])throw Error('Unknown form '+s.name);
    put(s.name,speciesName(s));
    // Forms that appear only during a battle, such as Palafin-Hero.
    for(const name of s.otherFormes||[]){
      const f=Dex.species.get(name);
      if(f.battleOnly&&!f.isNonstandard)ja[name]=speciesName(s);
    }
    if(lookalike(s))continue;
    const count=months.reduce((n,m)=>n+(m[s.name]?.usage.weighted||0),0);
    const pool=Dex.species.getMovePool(s.id),own=guess(s);
    const mix=(key,fallback,ok,most)=>[...new Set([...total(s.name,key).filter(ok),...fallback])].slice(0,most);
    const abilities=Object.values(s.abilities);
    picked.push([count,{
      name:s.name,
      abilities:mix('abilities',abilities,a=>abilities.includes(a),3),
      items:mix('items',own.items,name=>usable.some(i=>i.name===name)&&!noEffect.includes(name),8),
      teras:mix('teraTypes',own.teras,t=>Dex.types.get(t).exists,4),
      spreads:mix('spreads',total(s.name,'spreads').length?[]:own.spreads,x=>x.split(':')[1].split('/').reduce((a,b)=>a+ +b,0)>=400,5),
      moves:mix('moves',own.moves,m=>pool.has(toID(m)),16),
    }]);
  }
  for(const x of picked)if(!x[1].spreads.length)x[1].spreads=guess(Dex.species.get(x[1].name)).spreads;
  // Items that nobody brought, and a few without any effect here, are left out.
  const brought=new Set(months.flatMap(m=>Object.values(m).flatMap(p=>Object.entries(p.items).filter(x=>x[1]>=.001).map(x=>x[0]))));
  const items=usable.filter(i=>brought.has(i.name)&&!noEffect.includes(i.name));
  // Metronome is also a move, which keeps the plain key.
  for(const i of items)put(Dex.moves.get(i.name).exists?'item:'+i.name:i.name,words.item.get(i.id));
  for(const a of Dex.abilities.all())if(!a.isNonstandard&&a.exists&&a.id!=='noability')put(a.name,words.ability.get(a.id));
  for(const m of Dex.moves.all())if(!m.isNonstandard&&m.exists)put(m.name,words.move.get(m.num));
  for(const n of Dex.natures.all())put(n.name,words.nature.get(n.id));
  return {species:picked.sort((a,b)=>b[0]-a[0]).map(x=>x[1]),items:items.map(i=>i.name),ja,missing,clash};
}
if(require.main===module){
  const {missing,clash,...data}=build(process.argv[2],process.argv[3]);
  const sorted=Object.fromEntries(Object.keys(data.ja).sort().map(k=>[k,data.ja[k]]));
  fs.writeFileSync(path.resolve(__dirname,'../../../docs/dex.js'),
    '// Generated by research/reg-h/arena/dex.cjs. Names from PokéAPI, common sets from pkmn/smogon statistics.\n'+
    'const TeamDex = {\n"species":[\n'+data.species.map(s=>JSON.stringify(s)).join(',\n')+'\n],\n"items":'+JSON.stringify(data.items)+
    ',\n"ja":'+JSON.stringify(sorted)+'\n};\nif(typeof module===\'object\')module.exports=TeamDex;\n');
  console.log(data.species.length,'Pokémon,',data.items.length,'items');
  console.log('No Japanese name:',missing.join(', ')||'none');
  console.log('Same English name twice:',clash.join(', ')||'none');
}
module.exports={build};
