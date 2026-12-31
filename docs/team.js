'use strict';
// The team editor inside the settings dialog: choosing Pokémon, moves, items,
// abilities, Tera types and stats in Japanese. ui.js loads after this file and
// owns the battle, the saved data and the dialog itself.
const {Teams:TeamText,Dex:TeamRules,TeamValidator:TeamCheck,toID:teamID}=PokeCore;
const teamInfo=new Map(TeamDex.species.map(s=>[s.name,s]));
const statKeys=['hp','atk','def','spa','spd','spe'];
const statNames={hp:'HP',atk:'攻撃',def:'防御',spa:'特攻',spd:'特防',spe:'素早さ'};
const statLetters={hp:'H',atk:'A',def:'B',spa:'C',spd:'D',spe:'S'};
const spareItems=['Sitrus Berry','Focus Sash','Leftovers','Life Orb','Safety Goggles','Covert Cloak','Clear Amulet','Lum Berry'];
const evLimit=510;
// What the dialog shows: the team, one Pokémon, or a list to pick from.
let editing={view:'team'};
const teamName=id=>teamID(id)==='metronome'?jp('item:Metronome'):jp(id);
// Plain text for messages; the caller escapes it before it goes into the page.
const wordOf=id=>namesByID.get(teamID(id)==='metronome'?'itemmetronome':teamID(id))||String(id);
const setsOf=t=>{
  const sets=t.packed?TeamText.unpack(t.packed)||[]:[];
  return [...(t.order||sets.map((_,k)=>k+1).join(''))].map(n=>sets[Number(n)-1]);
};
const every=(value,given)=>Object.fromEntries(statKeys.map(key=>[key,given?.[key]??value]));
const evTotal=set=>statKeys.reduce((n,key)=>n+set.evs[key],0);
function readSpread(text){
  const [nature,evs]=text.split(':'),values=evs.split('/').map(Number);
  return {nature,evs:Object.fromEntries(statKeys.map((key,k)=>[key,values[k]]))};
}
const writeSpread=set=>set.nature+':'+statKeys.map(key=>set.evs[key]).join('/');
// Attack stays at 0 without a physical move, for Foul Play and confusion.
// Speed is 0 only for a nature that lowers it, which is how Trick Room teams are built.
function tuneIVs(set){
  const physical=set.moves.some(m=>{const d=TeamRules.moves.get(m);return d.category==='Physical'||d.id==='terablast'&&set.evs.atk>set.evs.spa;});
  if([0,31].includes(set.ivs.atk))set.ivs.atk=physical?31:0;
  if([0,31].includes(set.ivs.spe))set.ivs.spe=TeamRules.natures.get(set.nature).minus==='spe'&&!set.evs.spe?0:31;
  return set;
}
// A Pokémon with what is common on it, avoiding items the others hold.
function starter(species,used=[]){
  const info=teamInfo.get(species);
  const item=[...info.items,...spareItems].find(x=>!used.includes(x))||'';
  const choice=/^Choice /.test(item);
  const usable=info.moves.filter(m=>item!=='Assault Vest'&&!choice||TeamRules.moves.get(m).category!=='Status'||choice&&['Trick','Switcheroo'].includes(m));
  return tuneIVs({name:species,species,item,ability:info.abilities[0],moves:(usable.length?usable:info.moves).slice(0,4),
    teraType:info.teras[0],...readSpread(info.spreads[0]),ivs:every(31),level:50,gender:''});
}
function realStats(set){
  const base=TeamRules.species.get(set.species).baseStats,nature=TeamRules.natures.get(set.nature);
  return Object.fromEntries(statKeys.map(key=>{
    const half=Math.floor((2*base[key]+set.ivs[key]+Math.floor(set.evs[key]/4))/2);
    if(key==='hp')return [key,base.hp===1?1:half+60];
    return [key,Math.floor((half+5)*(nature.plus===key?110:nature.minus===key?90:100)/100)];
  }));
}
// Problems in Japanese, each naming the Pokémon to change. Empty when the team can battle.
function teamProblems(sets){
  const list=[],seen=new Map(),items=new Map();
  if(sets.length<4)list.push(`あと${4-sets.length}匹選ぶと対戦できます。`);
  if(sets.length>6)list.push('登録できるのは6匹までです。');
  for(const set of sets){
    const base=TeamRules.species.get(set.species).baseSpecies,item=TeamRules.items.get(set.item).name;
    if(seen.has(base))list.push(`${wordOf(set.species)}は1匹しか入れられません。`);
    seen.set(base,set);
    if(!item)continue;
    if(items.has(item))list.push(`${wordOf(item)}を${wordOf(items.get(item))}と${wordOf(set.species)}が持っています。同じ持ち物は1つまでです。`);
    items.set(item,set.species);
  }
  const rules=TeamCheck.get('gen9vgc2024regh');
  for(const set of sets){
    const errors=rules.validateSet(structuredClone(set),{});
    if(errors)list.push(...explain(errors,wordOf(set.species)));
  }
  return [...new Set(list)];
}
function explain(errors,who=''){
  // The other messages about a banned Pokémon only repeat that it is banned.
  const banned=errors.filter(text=>/ is (tagged|banned)/.test(text));
  const word=text=>{const name=wordOf(text);return name===text?`「${name}」`:name;};
  let whose=who;
  const rules=[
    [/^You must bring at least/,()=>'4匹以上を登録してください。'],
    [/Species Clause/,()=>'同じポケモンは1匹までです。'],[/Item Clause/,()=>'同じ持ち物は1つまでです。'],
    [/^\(You have more than \S+ (.+)\)$/,m=>word(m[1])+'が重なっています。'],
    [/^(.+?) is (?:tagged .+? )?(?:which is )?banned/,m=>word(m[1])+'はレギュレーションHでは使えません。'],
    [/^(.+?) is tagged/,m=>word(m[1])+'はレギュレーションHでは使えません。'],
    [/^(.+?) can't learn (.+)\.$/,m=>`${word(m[1])}は${word(m[2])}を覚えません。`],
    [/^(.+?) can't have (.+)\.$/,m=>`${word(m[1])}の特性に${word(m[2])}はありません。`],
    [/'s (?:move|item) (.+?) (?:does not exist|can't be transferred)/,m=>`${word(m[1])}はこの作品では使えません。`],
    [/has multiple copies of (.+)\.$/,m=>`${whose}の${word(m[1])}が重なっています。`],
    [/has no moves/,()=>`${whose}の技を1つ以上選んでください。`],
    [/exactly 0 EVs/,()=>`${whose}の努力値を振ってください。`],
    [/total EVs/,()=>`${whose}の努力値は合計${evLimit}までです。`],
    [/Terastal type/,()=>`${whose}のテラスタイプを選び直してください。`],
    [/^"(.+)" is an invalid (.+)\.$/,m=>`「${m[1]}」という${{item:'持ち物',move:'技',ability:'特性',nature:'性格'}[m[2]]||'名前'}は見つかりません。`],
    [/transforms in-battle/,()=>`${whose}は対戦中だけの姿なので、元の姿で登録してください。`],
  ];
  return [...new Set((banned.length?banned:errors.slice(0,3)).map(text=>{
    // The validator starts with the name of the Pokémon it is about.
    const subject=/^(.+?)(?:'s | has | is | can't | must )/.exec(text);
    whose=who||(subject?wordOf(subject[1]):'この編成');
    for(const [pattern,say] of rules){const m=pattern.exec(text);if(m)return say(m);}
    return `${whose}の組み合わせはこのルールでは使えません。（${text}）`;
  }))];
}
const titleOf=sets=>sets.slice(0,2).map(set=>wordOf(set.species)).join('＋');
// Change the team on the open tab. A ready-made team becomes the person's own
// copy, which is kept on this device even before it is used in a battle.
function changeTeam(edit,save=true){
  const old=draft.teams[tab],sets=setsOf(old).map(set=>({...set,level:50,nature:set.nature||'Serious',item:set.item||'',
    teraType:set.teraType||TeamRules.species.get(set.species).types[0],evs:every(0,set.evs),ivs:every(31,set.ivs)}));
  edit(sets);
  const t=draft.teams[tab]={id:'custom',key:old.key||'t'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36),
    title:titleOf(sets)||'新しいチーム',packed:sets.length?TeamText.pack(sets):'',hint:''};
  keepTeam(t,save);
}
function keepTeam(t,save){
  const at=mine.findIndex(x=>x.key===t.key);
  if(!t.packed){if(at>=0)mine.splice(at,1);}
  else if(at>=0)mine[at]=structuredClone(t);
  else{mine.unshift(structuredClone(t));mine.length=Math.min(mine.length,30);}
  editing.kept=true;
  if(save)persist();
}
function show(view,rest={}){
  if(editing.view==='set')editing.fine=!!$('fine')?.open;
  editing={...editing,find:'',type:'',all:false,sure:false,...rest,view};
  drawSetup();
  dialog.scrollTop=view==='team'?editing.top||0:0;
}
// Kana, width and case do not matter when searching, and English also works.
const plainText=text=>text.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[\s・（）()'’.-]/g,'');
const spriteSmall='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
function thumb(species){
  const s=TeamRules.species.get(species),id=SpriteIds[s.id]??SpriteIds[teamID(s.baseSpecies)];
  return `<span class="thumb" style="--type:${(types[s.types[0]]||types.Normal)[0]}">${emblem(s.types[0])}${id?`<img class="mini" loading="lazy" src="${spriteSmall+id}.png" alt="" width="48" height="48">`:''}</span>`;
}
const typeOptions=(first,current)=>options({'':first,...Object.fromEntries(Object.entries(types).filter(([k])=>k!=='Stellar').map(([k,v])=>[k,v[1]]))},current);
const natureText=id=>{
  const n=TeamRules.natures.get(id);
  return (namesByID.get(teamID(n.name))||'まじめ')+(n.plus?`（${statNames[n.plus]}↑ ${statNames[n.minus]}↓）`:'（補正なし）');
};
const spreadText=text=>{
  const {nature,evs}=readSpread(text);
  return natureText(nature).split('（')[0]+'　'+(statKeys.filter(key=>evs[key]).map(key=>statLetters[key]+evs[key]).join(' ')||'努力値なし');
};
function teamCards(sets){
  return sets.map((p,i)=>`<div class="roster-member"><button class="member" data-do="edit" data-k="${i}" aria-label="${jp(p.species)}の型を変える">${thumb(p.species)}<span class="flex">
      <b><em class="seat ${i<4?'':'rest'}">${i<2?'先発':i<4?'控え':'選出外'}</em>${jp(p.species)}</b><small>${jp(p.ability)} ／ ${teamName(p.item)||'持ち物なし'} ／ ${typeName(p.teraType||TeamRules.species.get(p.species).types[0])}テラス</small>
      <small>${p.moves.map(m=>jp(m)).join('・')||'技なし'}</small></span>${icon('edit',16)}</button>
      <span class="moveup"><button data-do="up" data-k="${i}" ${enabled(i>0)} aria-label="${jp(p.species)}を前へ">↑</button>
      <button data-do="down" data-k="${i}" ${enabled(i<sets.length-1)} aria-label="${jp(p.species)}を後ろへ">↓</button></span></div>`).join('');
}
function editorView(){
  const sets=setsOf(draft.teams[tab]),set=sets[editing.k];
  if(editing.view==='set')return setView(set,sets);
  const kind=editing.view,titles={species:set?`${jp(set.species)}と入れ替えるポケモン`:'ポケモンを選ぶ',item:`${jp(set?.species)}の持ち物`,move:`${jp(set?.species)}の技${editing.slot+1}`};
  return [titles[kind],`<div class="finder"><input id="find" type="search" aria-label="名前で探す" placeholder="名前で探す（ひらがなでも可）" autocomplete="off" value="${esc(editing.find)}">
    ${kind==='item'?'':`<select id="findtype" aria-label="タイプで絞り込む">${typeOptions('すべてのタイプ',editing.type)}</select>`}</div>
    <div id="picks">${pickList()}</div>`,''];
}
function pickList(){
  const sets=setsOf(draft.teams[tab]),set=sets[editing.k],{view:kind,type}=editing,query=plainText(editing.find);
  const match=(...names)=>!query||names.some(n=>plainText(n).includes(query));
  const word=id=>namesByID.get(teamID(id))||id;
  const kana=(a,b)=>word(a).localeCompare(word(b),'ja');
  let rows=[],hint='';
  if(kind==='species'){
    hint='よく使われる順です。選ぶと技・持ち物・努力値が入り、あとから変えられます。';
    const taken=new Set(sets.filter((_,k)=>k!==editing.k).map(p=>TeamRules.species.get(p.species).baseSpecies));
    for(const {name} of TeamDex.species){
      const s=TeamRules.species.get(name);
      if(type&&!s.types.includes(type)||!match(word(name),name))continue;
      const has=taken.has(s.baseSpecies);
      rows.push(`<button class="pick" data-do="choose" data-id="${esc(name)}" ${enabled(!has)}>${thumb(name)}<span class="flex"><b>${jp(name)}</b>
        <small>${s.types.map(t=>types[t][1]).join('・')}　${has?'チームにいます':statKeys.map(key=>statLetters[key]+s.baseStats[key]).join(' ')}</small></span></button>`);
    }
  }else if(kind==='item'){
    hint='よく持たせるものから並べています。';
    const holder=new Map(sets.filter((_,k)=>k!==editing.k).map(p=>[teamID(p.item),p.species]));
    const usual=teamInfo.get(set.species)?.items||[];
    const itemWord=id=>id==='Metronome'?namesByID.get('itemmetronome'):word(id);
    const list=[...usual,...TeamDex.items.filter(x=>!usual.includes(x)).sort((a,b)=>itemWord(a).localeCompare(itemWord(b),'ja'))];
    if(!query)rows.push(`<button class="pick ${set.item?'':'picked'}" data-do="choose" data-id=""><span class="flex"><b>持ち物なし</b></span></button>`);
    for(const name of list){
      if(!match(itemWord(name),name))continue;
      const has=holder.get(teamID(name));
      rows.push(`<button class="pick ${teamID(set.item)===teamID(name)?'picked':''}" data-do="choose" data-id="${esc(name)}" ${enabled(!has)}><span class="flex"><b>${teamName(name)}</b>${has?`<small>${jp(has)}が持っています</small>`:usual.includes(name)?'<small>よく持たせる</small>':''}</span></button>`);
    }
  }else{
    hint='よく使う技から並べています。';
    const usual=teamInfo.get(set.species)?.moves||[],known=new Set(usual.map(teamID));
    const rest=[...TeamRules.species.getMovePool(TeamRules.species.get(set.species).id)].filter(id=>!known.has(id)).map(id=>TeamRules.moves.get(id).name).sort(kana);
    const others=set.moves.filter((_,k)=>k!==editing.slot).map(teamID);
    if(!query&&!type&&set.moves[editing.slot])rows.push('<button class="pick" data-do="choose" data-id=""><span class="flex"><b>この技を外す</b></span></button>');
    for(const name of [...usual,...rest]){
      const m=TeamRules.moves.get(name),has=others.includes(m.id);
      if(type&&m.type!==type||!match(word(name),name))continue;
      const now=teamID(set.moves[editing.slot])===m.id;
      rows.push(`<button class="pick ${now?'picked':''}" data-do="choose" data-id="${esc(m.name)}" ${enabled(!has)}>${chip(m.type)}<span class="flex"><b>${jp(m.name)}</b>
        <small>${has?'もう覚えています':(m.category==='Status'?'変化':(m.category==='Physical'?'物理':'特殊')+'　威力 '+(m.basePower||'—'))+'　命中 '+(m.accuracy===true?'必中':m.accuracy)+(m.priority?'　優先度 '+(m.priority>0?'+':'')+m.priority:'')+(['allAdjacentFoes','allAdjacent'].includes(m.target)?'　範囲':'')}</small></span></button>`);
    }
  }
  if(!rows.length)return '<p>見つかりませんでした。別の名前で探すか、タイプの絞り込みを外してください。</p>';
  const most=editing.all?rows.length:60;
  return `<p class="picknote">${hint}</p>${rows.slice(0,most).join('')}${rows.length>most?`<button class="outline wide" data-do="all">残り${rows.length-most}件も表示</button>`:''}`;
}
function setView(set,sets){
  const s=TeamRules.species.get(set.species),info=teamInfo.get(s.name)||{abilities:[],teras:[],spreads:[]};
  set.evs=every(0,set.evs);set.ivs=every(31,set.ivs);set.nature||='Serious';set.teraType||=s.types[0];
  const abilities=[...new Set([...info.abilities,...Object.values(s.abilities)])];
  const teras=[...new Set([...info.teras,...Object.keys(types)])];
  return [jp(set.species),`<div class="sethead">${thumb(set.species)}<div class="flex"><b>${jp(set.species)}</b><small>${s.types.map(t=>types[t][1]).join('・')}</small></div>
      <button class="outline" data-do="swapout">入れ替える</button><button class="outline danger" data-do="drop">外す</button></div>
    <h3>技</h3>
    <div class="slots">${[0,1,2,3].map(k=>{
      const m=set.moves[k]&&TeamRules.moves.get(set.moves[k]);
      return `<button class="pick" data-do="pickmove" data-k="${k}">${m?chip(m.type)+`<span class="flex"><b>${jp(m.name)}</b><small>${m.category==='Status'?'変化':(m.category==='Physical'?'物理':'特殊')+'　威力 '+(m.basePower||'—')}</small></span>`:'<span class="flex"><b>技を選ぶ</b></span>'}${icon('chevron',15)}</button>`;
    }).join('')}</div>
    <h3>持ち物</h3>
    <button class="pick" data-do="pickitem"><span class="flex"><b>${teamName(set.item)||'持ち物なし'}</b></span>${icon('chevron',15)}</button>
    <div class="row pair"><label>特性<select id="setability">${options(Object.fromEntries(abilities.map(a=>[a,namesByID.get(teamID(a))||a])),TeamRules.abilities.get(set.ability).name)}</select></label>
      <label>テラスタイプ<select id="settera">${options(Object.fromEntries(teras.map(t=>[t,types[t]?.[1]||t])),set.teraType)}</select></label></div>
    <label>性格と努力値<select id="setspread">${spreadOptions(set)}</select></label>
    <details id="fine" ${editing.fine?'open':''}><summary>性格と努力値を細かく決める</summary>
      <label>性格<select id="setnature">${options(Object.fromEntries(TeamRules.natures.all().map(n=>[n.name,natureText(n.name)])),TeamRules.natures.get(set.nature).name)}</select></label>
      <div class="evs">${statKeys.map(key=>`<label><span>${statNames[key]}</span><input type="range" min="0" max="252" step="4" value="${set.evs[key]}" data-ev="${key}" aria-label="${statNames[key]}の努力値"><output id="ev-${key}">${set.evs[key]}</output></label>`).join('')}</div>
      <p id="ev-left">${leftText(set)}</p>
    </details>
    <div class="stats" id="real">${statRow(set)}</div>`,
    `<button class="primary" data-do="editback">${icon('check')}この型で決定</button>`];
}
function spreadOptions(set){
  const current=writeSpread(set),usual=teamInfo.get(TeamRules.species.get(set.species).name)?.spreads||[];
  return options(Object.fromEntries([...new Set([...usual.includes(current)?[]:[current],...usual])].map(x=>[x,spreadText(x)])),current);
}
const leftText=set=>`努力値の残り ${evLimit-evTotal(set)}（合計${evLimit}まで、1か所252まで）`;
const statRow=set=>Object.entries(realStats(set)).map(([key,n])=>`<span>${statNames[key]}<b>${n}</b></span>`).join('');
// Returns true when the press belonged to the editor.
function teamAction(key,d){
  const k=Number(d.k);
  const others=sets=>sets.filter((_,n)=>n!==editing.k).map(p=>TeamRules.items.get(p.item).name);
  switch(key){
    case 'edit':show('set',{k,top:dialog.scrollTop,fine:false});return true;
    case 'add':show('species',{k:setsOf(draft.teams[tab]).length,from:'team',top:dialog.scrollTop});return true;
    case 'swapout':show('species',{from:'set'});return true;
    case 'pickitem':show('item',{from:'set'});return true;
    case 'pickmove':show('move',{slot:k,from:'set'});return true;
    case 'editback':show(editing.view==='set'?'team':editing.from);return true;
    case 'all':editing.all=true;$('picks').innerHTML=pickList();return true;
    case 'drop':changeTeam(sets=>sets.splice(editing.k,1));show('team');return true;
    case 'empty':
      draft.teams[tab]={id:'custom',title:'新しいチーム',packed:'',hint:''};
      show('species',{k:0,from:'team',top:0});return true;
    case 'forget':
      if(!editing.sure){editing.sure=true;drawSetup();return true;}
      mine=mine.filter(t=>t.key!==draft.teams[tab].key);persist();
      draft.teams[tab]=structuredClone(teams[tab].key===draft.teams[tab].key?roster[0]:teams[tab]);
      show('team',{top:0});return true;
    case 'choose':{
      const {view,k:at,slot}=editing;
      changeTeam(sets=>{
        if(view==='species')sets[at]=starter(d.id,others(sets));
        else if(view==='item')sets[at].item=d.id;
        else{
          if(d.id)sets[at].moves[Math.min(slot,sets[at].moves.length)]=d.id;
          else sets[at].moves.splice(slot,1);
          tuneIVs(sets[at]);
        }
      });
      show(editing.from);return true;
    }
  }
  return false;
}
// Selects in the editor. Returns true when the change belonged to it.
function teamChange(t){
  const edits={
    setability:set=>set.ability=t.value,
    settera:set=>set.teraType=t.value,
    setspread:set=>tuneIVs(Object.assign(set,readSpread(t.value))),
    setnature:set=>{set.nature=t.value;tuneIVs(set);},
  };
  if(t.id==='findtype'){editing.type=t.value;$('picks').innerHTML=pickList();return true;}
  if(t.id==='find')return true;
  if(t.dataset?.ev){$('setspread').innerHTML=spreadOptions(setsOf(draft.teams[tab])[editing.k]);persist();return true;}
  if(!edits[t.id])return false;
  editing.fine=!!$('fine')?.open;
  changeTeam(sets=>edits[t.id](sets[editing.k]));
  drawSetup();
  return true;
}
// Typing and sliders update only their own part, so the keyboard and the
// slider under the finger stay where they are.
function teamInput(t){
  if(t.id==='find'){editing.find=t.value;$('picks').innerHTML=pickList();return;}
  const key=t.dataset?.ev;
  if(!key)return;
  let set;
  changeTeam(sets=>{
    set=sets[editing.k];
    const room=evLimit-evTotal(set)+set.evs[key];
    set.evs[key]=Math.min(Number(t.value),252,Math.floor(room/4)*4);
    tuneIVs(set);
  },false);
  t.value=set.evs[key];
  $('ev-'+key).textContent=set.evs[key];
  $('ev-left').textContent=leftText(set);
  $('real').innerHTML=statRow(set);
}
