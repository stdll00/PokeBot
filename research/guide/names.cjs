// Read fact tables from PokeAPI, locally. Only names actually used here are kept.
// https://github.com/PokeAPI/pokeapi/tree/aed0e7b8bd0f4a297fdc3dd9a3696037a7c203a5/data/v2/csv
const fs=require('node:fs');
const path=require('node:path');
const {dex:Dex}=require('../champions/rules.cjs');
const dir=process.argv[2];
const normalized=k=>k.toLowerCase().replace(/[^a-z0-9]/g,'');
function names(kind) {
  const filename=path.join(dir,kind+'_names.csv');
  const records=fs.readFileSync(filename,'utf8').trim().split(/\r?\n/).slice(1);
  const byNumber={},byEnglish={};
  for (const row of records) {
    const [n,lang,word]=row.split(',');
    if (lang==='1') byNumber[n]=word;
    if (lang==='9') byEnglish[normalized(word)]=byNumber[n];
  }
  return {byNumber,byEnglish};
}
const species=names('pokemon_species').byNumber,move=names('move').byNumber;
const english=Object.assign({},...['item','ability','nature','type'].map(k=>names(k).byEnglish));
const suffix={Sensu:'まいまい','Pom-Pom':'ぱちぱち',Mow:'カット',Frost:'フロスト','Low-Key':'ロー',Eternal:'えいえんのはな',Bond:'きずなへんげ',Bloodmoon:'アカツキ',F:'♀',Alola:'アローラ',Hisui:'ヒスイ',Galar:'ガラル',Dusk:'たそがれ',
  Heat:'ヒート',Wash:'ウォッシュ','Blue-Striped':'青','White-Striped':'白','Paldea-Aqua':'ウォーター','Paldea-Blaze':'ブレイズ'};
const override={'Greninja-Bond':'ゲッコウガ',Basculegion:'イダイトウ（♂）',Indeedee:'イエッサン（♂）',Basculin:'バスラオ（赤）'};
const ja={};
function record(p) {
  const s=Dex.species.get(p.species);
  if (s.forme && !suffix[s.forme]) throw Error('Unknown forme '+p.species);
  ja[p.species]=override[p.species]||species[s.num]+(s.forme?'（'+suffix[s.forme]+'）':'');
  if(p.teraType)ja['type:'+p.teraType]=english[normalized(p.teraType)];
  for (const key of [p.ability,p.item,p.nature].filter(Boolean)) {
    // The two new stones are absent from the pinned name table.
    ja[key]=['Golisopite','Absolite Z'].includes(key)?key:english[normalized(key)];
  }
  for (const m of p.moves) ja[m]=move[Dex.moves.get(m).num];
}
const profiles=process.argv[3]?new Map(JSON.parse(fs.readFileSync(process.argv[3]))):require('./plans.cjs').teams();
for(const p of profiles.values())p.sets.forEach(record);
const missing=Object.keys(ja).filter(k=>!ja[k]||ja[k].includes('undefined'));
if (missing.length) throw Error('Missing '+missing.join('/'));
console.log(JSON.stringify(Object.fromEntries(Object.keys(ja).sort().map(k=>[k,ja[k]])),null,2));
