'use strict';
const engine=createArena(PokeCore);
const {Teams,Dex,toID}=PokeCore;
const {roster}=Roster,ja={...TeamDex.ja,...Roster.ja};
const $=id=>document.getElementById(id);
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const namesByID=new Map(Object.entries(ja).map(([key,v])=>[toID(key),v]));
const jp=str=>esc(namesByID.get(toID(str))||str||'');
const color=i=>i===0?'blue':'red';
const hp=p=>Math.ceil(100*p.hp/p.maxhp);
const tag=i=>`<span class="badge ${color(i)}">P${i+1}</span>`;
const typeName=t=>types[t]?.[1]||t;
const name=p=>jp(p.species.name).replace(/^(.+)（(ヒスイ|アローラ|ガラル|パルデア|ヒート|ウォッシュ|フロスト|スピン|カット)）$/,'$2$1');
const enabled=v=>v?'':'disabled';
const stat={atk:'攻撃',def:'防御',spa:'特攻',spd:'特防',spe:'素早さ',accuracy:'命中',evasion:'回避'};
const short={atk:'攻',def:'防',spa:'特攻',spd:'特防',spe:'速',accuracy:'命',evasion:'避'};
const statuses={brn:'やけど',frz:'こおり',par:'まひ',psn:'どく',slp:'ねむり',tox:'もうどく',fnt:'ひんし'};
const conditions={raindance:'雨',sunnyday:'晴れ',snow:'雪',sandstorm:'砂嵐',trickroom:'トリックルーム',tailwind:'おいかぜ',electricterrain:'エレキフィールド',psychicterrain:'サイコフィールド',grassyterrain:'グラスフィールド',mistyterrain:'ミストフィールド'};
const weather=w=>conditions[toID(w)]||jp(w);
const difficulty={easy:'初級',normal:'標準',expert:'上級',combo:'連携→上級'};
// Order of the AI suggestions for a person. Both show the same comparison.
const adviceModes={combo:'連携を先頭に',expert:'評価順'};
const modes=[['single','control','片側手動'],['both','users','両側手動'],['auto','cpu','全自動']];
const fmtMove=m=>m.id==='recharge'?'反動で動けない':m.id==='struggle'?'わるあがき':jp(Dex.moves.get(m.id).name);
const options=(obj,current)=>Object.entries(obj).map(([key,text])=>`<option value="${key}" ${key===current?'selected':''}>${esc(text)}</option>`).join('');
const dialog=$('dialog');
const params=new URLSearchParams(location.search);
// Settings, teams and the battle are kept on this device between visits.
const storeKey='pokebot:v1';
const store={
  get(){try{return JSON.parse(localStorage.getItem(storeKey)||'null');}catch{return null;}},
  set(value){try{localStorage.setItem(storeKey,JSON.stringify(value));}catch{}},
};
// Custom teams travel in links as the packed team in base64url.
const b64=text=>btoa(String.fromCharCode(...new TextEncoder().encode(text))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unb64=text=>new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)));
let linkError='';
function fromLink(key){
  const id=params.get(key);
  let team=null;
  if(id==='custom'&&params.get(key+'Data')){
    let packed='';
    try{packed=unb64(params.get(key+'Data'));}
    catch{linkError='リンクのチームを読み込めませんでした。リンクが途中で切れていないか確認してください。';}
    if(packed){
      try{team=engine.custom(Teams.export(Teams.unpack(packed)));team.title=titleOf(Teams.unpack(team.packed));}
      catch(err){linkError='リンクのチームを読み込めませんでした。'+(err.problems?explain(err.problems).join(''):err.message);}
    }
  }else team=roster.find(t=>t.id===id);
  if(!team)return null;
  team=structuredClone(team);
  const order=params.get(key+'Order')||'',size=Teams.unpack(team.packed).length;
  if([...order].sort().join('')===Array.from({length:size},(_,k)=>k+1).join(''))team.order=order;
  return team;
}
// Teams the person has built on this device, newest first.
const stored=store.get();
let mine=Array.isArray(stored?.mine)?stored.mine.filter(t=>t?.id==='custom'&&typeof t.key==='string'&&typeof t.packed==='string'&&Teams.unpack(t.packed)?.length):[];
const linked=['team','opponent','ai','mode'].some(key=>params.has(key));
const saved=linked?null:stored;
let teams=saved?.teams||[fromLink('team')||roster[0],fromLink('opponent')||roster.find(t=>t.id==='rain')];
const openingLevel=params.get('ai')==='combo'?'combo':'normal';
// Teams from before the list of own teams existed join it.
if(Array.isArray(saved?.teams))for(const t of saved.teams)if(t?.id==='custom'&&!t.key&&t.packed){
  t.key='old'+toID(t.packed).slice(0,24);
  if(!mine.some(q=>q.key===t.key))mine.push(structuredClone(t));
}
let levels=saved?.levels||[openingLevel,'expert'],mode=saved?.mode||(params.get('mode')==='auto'?'auto':'single'),manual=saved?.manual??0;
let advice=adviceModes[saved?.advice]?saved.advice:'combo';
let b,playing=false,delay=1650,timer,pending,cur,choices,slot,selection,view,terastallize,committed,handoff;
let draft,tab,logIndex=0,lastSide=0,logRows=[],logItems=[],flash,record=[];
let busy=false,ticket=0;
let advised=null,estimates=null,shift=new Map();
const human=i=>mode==='both'||(mode==='single'&&manual===i);
const identity=i=>human(i)?'プレイヤー '+(i+1):'CPU';
function message(text){
  const toast=$('toast');
  toast.textContent=text;toast.hidden=false;
  // An open dialog covers everything except what was shown after it.
  toast.hidePopover?.();toast.showPopover?.();
  clearTimeout(flash);flash=setTimeout(()=>{toast.hidden=true;toast.hidePopover?.();},3800);
}
function download(file,content,type='text/plain'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=file;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function mount(title,body,foot='',back=''){
  clearTimeout(timer);
  // The team editor keeps one size while its lists grow and shrink.
  dialog.className=foot||back?'full':'';
  dialog.innerHTML=`<div class="panelhead">${back?`<button data-do="${back}" aria-label="戻る">${icon('back')}</button>`:''}<h2>${title}</h2><button data-do="close" aria-label="閉じる">${icon('close')}</button></div><div class="dialog-body">${body}</div>${foot?`<div class="actions dialog-foot">${foot}</div>`:''}`;
  if(!dialog.open)dialog.showModal();
}
function sideOf(id){return id?.startsWith('p2')?1:0;}
function subject(id){
  if(!id)return '';
  const raw=id.split(': ')[1]||'';
  const team=Teams.unpack(teams[sideOf(id)].packed);
  const set=team.find(p=>p.name===raw||Dex.species.get(p.species).baseSpecies===raw);
  return jp(set?.species||raw);
}
function appendLog(html,classname){
  const el=document.createElement('div');
  el.className=classname;el.innerHTML=html;
  $('log').append(el);logRows.push(el.textContent);logItems.push([html,classname]);
}
function persist(){
  store.set({teams,mine,levels,mode,manual,advice,battle:b?.toJSON()??null,log:logItems,record,lastSide});
}
// Continue the saved battle after a reload. Returns false to start a new one.
function resume(){
  if(!saved?.battle)return false;
  try{
    b=PokeCore.Battle.fromJSON(saved.battle);
    logIndex=b.log.length;logRows=[];logItems=[];
    record=Array.isArray(saved.record)?saved.record:[];lastSide=saved.lastSide===1?1:0;
    lastPlayer=0;committed=[null,null];playing=false;
    $('log').replaceChildren();
    for(const [html,classname] of Array.isArray(saved.log)?saved.log:[])appendLog(String(html),String(classname));
    $('log').scrollTop=$('log').scrollHeight;
    nextPlayer();
  }catch(err){console.error(err);return false;}
  message('前回の対戦を続きから再開しました。「再戦」で最初から始められます。');
  return true;
}
// Start from the saved battle, or a new one. Damaged saved data falls back
// to the default teams and settings instead of leaving a blank page.
function boot(){
  if(resume())return;
  try{restart();return;}
  catch(err){console.error(err);}
  teams=[roster[0],roster.find(t=>t.id==='rain')];levels=['normal','expert'];mode='single';manual=0;advice='combo';
  restart();
  message('保存データを読み込めなかったため、初期設定で始めました。');
}
// A link that opens the same teams, order and AI settings.
function shareLink(list,ai,startMode){
  const base=location.protocol==='file:'?'https://stdll00.github.io/PokeBot/':location.origin+location.pathname;
  const query=new URLSearchParams();
  list.forEach((t,i)=>{
    const key=i?'opponent':'team';
    query.set(key,t.id);
    if(t.id==='custom')query.set(key+'Data',b64(t.packed));
    if(t.order)query.set(key+'Order',t.order);
  });
  if(ai==='combo')query.set('ai','combo');
  if(startMode==='auto')query.set('mode','auto');
  return base+'?'+query;
}
function readLog(){
  const labels={'-crit':'急所に当たった！','-supereffective':'効果は抜群！','-resisted':'効果はいまひとつ…','-immune':'効果がない！','-miss':'攻撃が外れた','-fail':'技が失敗した','-clearallboost':'能力変化が元に戻った'};
  const log=$('log');
  for(;logIndex<b.log.length;logIndex++){
    let line=b.log[logIndex];
    // Split requests contain exact HP and the public percentage twice.
    if(line.startsWith('|split|')){line=b.log[logIndex+1];logIndex+=2;}
    const [,event,w='',v='',n='',info='']=line.split('|');
    if(event==='turn'){appendLog('TURN '+String(w).padStart(2,'0'),'turnline');continue;}
    const i=/^p[12]/.test(w)?sideOf(w):lastSide;
    const who=()=>`<strong>${subject(w)}</strong>`;
    let text='',minor=false;
    switch(event){
      case 'switch':case 'drag':text=`P${i+1} は ${who()} を繰り出した！`;break;
      case 'move':
        lastSide=i;
        text=`${who()} の <b>${jp(v)}</b>！`;
        if(/^p[12]/.test(n)&&n!==w&&!info.includes('spread'))text+=` → ${sideOf(n)===i?'味方の':''}${subject(n)}`;
        break;
      case '-damage':case '-heal':text=subject(w)+(event==='-heal'?' が回復':' にダメージ')+'　HP '+esc(v.split(' ')[0]);minor=true;break;
      case 'faint':text=who()+' は倒れた。';break;
      case '-terastallize':text=who()+` が ${typeName(v)}テラスタル！`;break;
      case '-boost':case '-unboost':case '-setboost':
        text=`${subject(w)} の ${stat[v]||esc(v)} ${event==='-unboost'?'−':event==='-boost'?'＋':'→ '}${esc(n)}`;minor=true;break;
      // Weather set by an ability carries [from] and [of]; only per-turn upkeep repeats.
      case '-weather':if(v!=='[upkeep]')text=w==='none'?'天候が元に戻った':`天候が ${weather(w)} になった。`;break;
      case '-copyboost':text=`${who()} が ${subject(v)} の能力変化をコピー！`;break;
      case '-enditem':text=who()+` が ${teamName(v)} を消費した。`;break;
      case '-ability':text=who()+` の ${jp(v)}！`;break;
      case '-activate':
        if(v==='ability: Symbiosis')text=who()+' のきょうせい！ '+subject(info.replace('[of] ',''))+' に '+jp(n)+' を渡した。';
        if(v==='ability: Commander')text=who()+' のしれいとう！ ヘイラッシャと合体！';
        break;
      case '-status':text=who()+` は ${statuses[v]||esc(v)} になった。`;break;
      case '-curestatus':text=who()+` の ${statuses[v]||esc(v)} が治った。`;break;
      case '-fieldstart':case '-fieldend':text=weather(w.replace('move: ',''))+(event==='-fieldstart'?' が始まった。':' が終わった。');break;
      case '-sidestart':case '-sideend':text=`P${i+1} の `+weather(v.replace('move: ',''))+(event==='-sidestart'?' が始まった。':' が終わった。');break;
      case '-start':
        if(v.startsWith('perish'))text=who()+' のほろびのカウント '+esc(v.at(-1));
        else if(v==='confusion')text=who()+' は混乱した。';
        else if(v==='Substitute')text=who()+' はみがわりを出した。';
        else if(v.startsWith('ability: '))text=who()+' の '+jp(v.slice(9))+'！';
        break;
      case '-hitcount':text=`${esc(v)} 回当たった！`;minor=true;break;
      case '-prepare':text=who()+` は ${jp(v)} の準備をしている。`;break;
      case '-clearnegativeboost':text=subject(w)+' の下がった能力が元に戻った';minor=true;break;
      case '-endability':text=who()+` の ${jp(v)} が消えた。`;break;
      case '-end':
        if(v==='confusion')text=who()+' の混乱が解けた。';
        else if(v==='Substitute')text=who()+' のみがわりが消えた。';
        else if(v.startsWith('ability: '))text=jp(v.slice(9))+' の効果が切れた。';
        break;
      case '-singleturn':text=who()+' の '+jp(v.replace('move: ',''))+'！';minor=true;break;
      case 'cant':text=who()+' は'+(v==='flinch'?'ひるんだ！':'動けない！');break;
      case 'win':text=esc(w)+' の勝利！';break;
      case 'tie':text='引き分け';break;
      default:if(labels[event]){text=labels[event];minor=true;}
    }
    if(text)appendLog(text,'event '+color(i)+(minor?' muted':''));
  }
  log.scrollTop=log.scrollHeight;
}
function renderTeams(){
  $('teams').innerHTML=`<div class="panelhead"><h2>${icon('users')} 対戦チーム</h2><button data-do="team" title="手持ちを変える" aria-label="手持ちを変える">${icon('edit',17)}</button></div>`+
    b.sides.map((s,i)=>`<section class="side ${color(i)}">
    <div class="vsline"><strong>${tag(i)} ${identity(i)}</strong>
    ${human(i)?`<span class="remain">残り ${s.pokemonLeft} 匹</span>`:`<select aria-label="P${i+1} のAI強度" data-level="${i}">${options(difficulty,levels[i])}</select>`}</div>
    <button class="team-title" data-do="setup" data-i="${i}">${esc(teams[i].title)}${icon('chevron',15)}</button>
    <div class="members">${s.pokemon.map((p,k)=>`<button class="${k>=2?'benched ':''}${p.hp?'':'out'}" data-do="info" data-i="${i}" data-k="${k}">${chip(p.getTypes()[0])}${name(p)}</button>`).join('')}</div>
    </section>`).join('');
}
// Pokémon images come from the PokéAPI sprites repository by URL. Until an
// image has loaded, or when it cannot (offline, blocked, missing), the token
// keeps its type emblem, and the name stays on the plate either way.
const spriteBase='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
const spriteState=new Map();
function spriteURL(species){
  const id=SpriteIds[species.id]??SpriteIds[toID(species.baseSpecies)];
  return id?spriteBase+id+'.png':'';
}
function sprite(species){
  const url=spriteURL(species);
  if(!url||typeof Image!=='function')return '';
  const state=spriteState.get(url);
  if(state==='ok')return `<img class="sprite" src="${esc(url)}" alt="" draggable="false">`;
  if(!state){
    spriteState.set(url,'wait');
    const img=new Image();
    img.onload=()=>{spriteState.set(url,'ok');if(b)renderField();};
    img.onerror=()=>spriteState.set(url,'fail');
    img.src=url;
  }
  return '';
}
function fieldUnit(p,i,k){
  const loc=(cur===i?-1:1)*(k+1);
  const valid=!handoff&&view==='target'&&pending.some(x=>x.target===loc);
  const focus=cur===i&&slot===k&&!handoff&&view==='move';
  const type=p.getTypes()[0],percent=hp(p);
  // HP at the start of the last turn, to show what the turn changed.
  const was=shift.get(p)??p.hp,change=p.hp-was;
  const mods=Object.entries(p.boosts).filter(([,v])=>v).map(([key,v])=>`<span class="${v<0?'bad':''}">${short[key]}${v>0?'+':''}${v}</span>`);
  if(p.status)mods.unshift(`<span class="bad">${statuses[p.status]||''}</span>`);
  if(p.volatiles.perishsong)mods.unshift(`<span class="bad">滅 ${p.volatiles.perishsong.duration}</span>`);
  return `<button class="unit ${color(i)} ${k?'b':''} ${!p.hp||p.volatiles.commanding?'faint':''} ${valid?'valid':''} ${focus?'sel':''}" data-do="${valid?'target':'info'}" data-loc="${loc}" data-i="${i}" data-k="${k}" aria-label="P${i+1} ${name(p)} HP ${p.hp}/${p.maxhp}">
    <div class="token ${p.terastallized?'tera':''}" style="--type:${types[type]?.[0]||'#588bb9'}"><div class="core"><div>${emblem(type)}</div></div>${p.hp?sprite(p.species):''}</div>
    <div class="plate"><div class="row"><em>P${i+1}</em><span class="name">${name(p)}</span>${p.terastallized?icon('gem',14):''}<small>Lv.50</small></div>
    <span class="bar" style="--was:${Math.ceil(100*was/p.maxhp)}%"><i style="width:${percent}%;${percent<=20?'background:#ea524a':percent<=50?'background:#f6ad31':''}"></i></span>
    <div class="hp"><b>HP</b>${change?`<i class="${change<0?'down':'up'}">${change<0?'−':'＋'}${Math.abs(change)}</i>`:''}<span>${p.volatiles.commanding?'合体中':p.hp+' / '+p.maxhp}</span></div>
    ${p.hp?`<div class="mods">${mods.join('')}</div>`:''}</div></button>`;
}
function renderField(){
  const f=b.field;
  const env=[f.weather,f.terrain,f.getPseudoWeather('trickroom')?'trickroom':''].filter(Boolean).map(t=>`<span class="env">${t==='raindance'?icon('rain',16):''}${weather(t)}</span>`);
  for(const s of b.sides)if(s.sideConditions.tailwind)env.push(`<span class="env">P${s.n+1} 追い風</span>`);
  $('arena').innerHTML=`<div class="fieldtags"><span>TURN <strong>${String(b.turn).padStart(2,'0')}</strong></span>${env.join('')}</div>
  <div class="pad red"></div><div class="pad"></div>`+b.sides.map((s,i)=>s.active.map((p,k)=>fieldUnit(p,i,k)).join('')).join('');
  let content='';
  if(b.ended)content=`<h2>${b.winner?esc(b.winner)+' の勝利！':'引き分け'}</h2><p>${b.turn} ターンで決着</p><button data-do="restart" class="primary">${icon('restart')}もう一度対戦</button>`;
  else if(handoff)content=`<h2>P${cur+1} の入力です</h2><p>画面を交代してください</p><button data-do="ready">入力を始める ${icon('arrow')}</button>`;
  $('veil').hidden=!content;
  $('veil').innerHTML=content;
}
function available(){
  const other=selection[1-slot];
  const valid=choices.filter(pair=>!other||pair[1-slot].cmd===other.cmd);
  return [...new Map(valid.map(pair=>[pair[slot].cmd,pair[slot]])).values()];
}
function detailOrder(s,x,pair){
  if(!x)return '未選択';
  if(x.pass)return '待機';
  if(x.swap)return (x.revival?'蘇生 ':'交代 ')+name(s.pokemon[x.swap-1]);
  const swap=x.target<0&&pair[-x.target-1]?.swap;
  const target=swap?s.pokemon[swap-1]:x.target&&(x.target>0?s.foe:s).active[Math.abs(x.target)-1];
  return (x.tera?'◆ ':'')+fmtMove(x)+(target?' → '+name(target):'');
}
// Damage of each move this turn, calculated once per turn and side.
function damageNow(){
  const key=[cur,b.turn,b.log.length].join();
  if(estimates?.key!==key||estimates.battle!==b){
    let list=[{},{}];
    try{list=engine.damages(b,cur);}catch(err){console.error(err);}
    estimates={key,battle:b,list};
  }
  return estimates.list;
}
const range=d=>{
  const lo=Math.floor(d.min*100),hi=Math.floor(d.max*100);
  return d.effect==='none'?'無効':(lo===hi?lo:lo+'–'+hi)+'%';
};
const damageText=(d,label='')=>`<i class="${d.sure?'sure':d.maybe?'maybe':''}">${label}${d.sure?'倒せる':range(d)}</i>`;
function damageNote(d){
  if(!d)return '';
  const effect={super:'効果は抜群',weak:'効果はいまひとつ'}[d.effect];
  const text=range(d)+(d.sure?' 倒せる':d.maybe?' 乱数で倒せる':d.holds?' HP1で耐える':'');
  return `<small class="reach"><i class="${d.sure?'sure':d.maybe?'maybe':''}">${text}</i>${effect?`<i>${effect}</i>`:''}${d.tera?`<i>テラスタル後 ${range(d.tera)}</i>`:''}</small>`;
}
function moveCard(m,list,p){
  const d=Dex.moves.get(m.id);
  const type=m.id==='terablast'&&(terastallize||p.terastallized)?p.teraType:d.type;
  const pp=m.pp!=null?m.pp+'/'+m.maxpp:'';
  const cls=selection[slot]?.id===m.id?'picked':'';
  const can=list.some(a=>a.id===m.id&&!!a.tera===terastallize);
  const bp=m.id==='storedpower'?20*(1+Object.values(p.boosts).reduce((n,x)=>n+Math.max(0,x),0)):
    ['waterspout','eruption'].includes(m.id)?Math.max(1,Math.floor(150*p.hp/p.maxhp)):
    m.id==='fling'?Dex.items.get(p.item).fling?.basePower:m.id==='acrobatics'&&!p.item?110:d.basePower;
  const sub=d.category==='Status'?'変化':(d.category==='Physical'?'物理':'特殊')+'　威力 '+(bp||'—');
  const hits=damageNow()[slot]?.[terastallize]?.[m.id]||damageNow()[slot]?.[false]?.[m.id]||{};
  const foes=[1,2].filter(loc=>hits[loc]),ally=d.target==='allAdjacent'&&(hits[-1]||hits[-2]);
  const reach=foes.map(loc=>damageText(hits[loc],foes.length>1||b.sides[1-cur].active.filter(q=>q.hp).length>1?loc===1?'左 ':'右 ':'')).join('')+(ally?damageText(ally,'味方 '):'');
  return `<button class="${cls}" ${enabled(can)} data-do="move" data-id="${m.id}" title="${fmtMove(m)} ${typeName(type)} ${sub} 命中 ${d.accuracy===true?'必中':d.accuracy||'—'}">
    ${chip(type)}<span><b>${fmtMove(m)}</b><small>${sub}${pp?`<span class="mobile-pp">　PP ${m.pp}</span>`:''}</small>${reach?`<small class="reach">${reach}</small>`:''}</span>
    <span class="pp">${pp?'PP '+pp:''}</span></button>`;
}
function autoBox(){
  const latest=record.at(-1);
  return `<div class="auto-panel"><h2>${icon('cpu')} ${b.ended?'対戦終了':playing?'自動対戦中':'一時停止中'}</h2>
    <p class="caption">${latest?`直前の行動　·　ターン ${latest.turn}`:'両チームの行動をAIが決めます。操作モードは対戦中でも変更できます。'}</p>
    <div class="moves">${(latest?.orders||b.sides.map(s=>s.active.map(p=>[name(p),'待機中']))).map((pair,i)=>pair.map(([n,action])=>`<button disabled class="${color(i)}">${tag(i)}<b>${n}</b><small>${action}</small></button>`).join('')).join('')}</div></div>
    <div class="actions">${b.ended?`<button class="outline" data-do="download">${icon('download')}ログを保存</button><button class="primary" data-do="team">手持ちを変える</button>`:
    `<select id="delay" aria-label="再生速度">${options({350:'高速',1650:'標準速度',3200:'低速'},String(delay))}</select>
    <button data-do="step" class="outline" ${enabled(!busy)}>${icon('step')}1手進める</button>
    <button class="primary" data-do="play">${icon(playing?'pause':'play')}${playing?'一時停止':'再開'}</button>`}</div>`;
}
function renderOrders(){
  const panel=$('orders');
  if(b.ended||mode==='auto'){panel.innerHTML=autoBox();return;}
  if(handoff||cur==null){
    panel.innerHTML=`<div class="center">${icon('control',28)}${handoff?'前のプレイヤーの行動は非表示です。':'CPU が交代を選んでいます…'}</div>`;return;
  }
  if(view==='advice'){panel.innerHTML=adviceBox();return;}
  const s=b.sides[cur],p=s.active[slot],list=available();
  const forced=s.requestState==='switch';
  const current=s.activeRequest.active?.[slot];
  const canTera=list.some(x=>x.tera);
  const swaps=list.filter(x=>x.swap);
  const isSwitch=view==='switch';
  const complete=selection.every(Boolean);
  let actions='',note='';
  const tabs=s.active.map((q,k)=>`<button data-do="slot" data-k="${k}" aria-pressed="${slot===k}" ${enabled(choices.some(c=>!c[k].pass))}>
    <span class="number">${selection[k]?icon('check',15):k+1}</span>
    <span><strong>${name(q)}</strong>${selection[k]?`<small>${detailOrder(s,selection[k],selection)}</small>`:''}</span></button>`).join('');
  let buttons=`<button data-do="tera" class="tera" aria-pressed="${terastallize}" ${enabled(canTera)}>${icon('gem',17)}テラスタル${canTera?'・'+typeName(p.teraType):''}</button>
    <button data-do="switch" ${enabled(swaps.length)}>${icon('swap',17)}交代</button>`;
  if(view==='target'){
    buttons=`<button data-do="cancel">${icon('back')} 技に戻る</button>`;
    note=`${fmtMove(pending[0])} の対象を選択`;
    actions=pending.map(a=>{
      const q=(a.target>0?s.foe:s).active[Math.abs(a.target)-1];
      const side=a.target>0?'相手':q===p?'自分':'味方';
      const d=(damageNow()[slot]?.[!!a.tera]||{})[a.id]?.[a.target];
      return `<button data-do="target" class="${a.target<0?'ally':''}" data-loc="${a.target}">${chip(q.getTypes()[0])}<span><b>${name(q)}</b><small>${side}　HP ${q.hp}/${q.maxhp}</small>${damageNote(d)}</span></button>`;
    }).join('');
  }else if(isSwitch){
    buttons=forced?`<b>${swaps[0]?.revival?'蘇生するポケモン':'次に出すポケモン'}</b>`:`<button data-do="cancel">${icon('back')} 技に戻る</button>`;
    note=swaps[0]?.revival?'ひんしの味方を選択':'控えを選択';
    actions=swaps.map(a=>{
      const q=s.pokemon[a.swap-1];
      return `<button data-do="swap" data-k="${a.swap}">${chip(q.getTypes()[0])}<span><b>${name(q)}</b><small>${a.revival?'蘇生':'HP '+q.hp+'/'+q.maxhp}　${jp(Dex.abilities.get(q.ability).name)}</small></span></button>`;
    }).join('');
    if(list.some(a=>a.pass))actions+=`<button data-do="pass">こちらの枠を空ける</button>`;
  }else{
    actions=current.moves.map(m=>moveCard(m,list,p)).join('');
    note='行動を選んでください';
  }
  if(complete&&view!=='target')note='両方の行動を確認してください';
  const ready=complete&&view!=='target';
  panel.innerHTML=(b.turn===1&&!record.length?teamStrip():'')+`<div class="command-head ${color(cur)}"><div class="tabs">${tabs}</div><div class="buttons">${buttons}</div></div>
    <div class="moves">${actions}</div>
    <div class="actions"><span class="note">${tag(cur)}${note}</span>
    ${selection.some(x=>x&&!x.pass)?'<button class="outline" data-do="clear" aria-label="選び直す" title="選び直す">'+icon('back',16)+'</button>':''}
    <button class="outline" data-do="suggest" title="候補の行動を比べる">${icon('sparkle',17)}AI提案</button>
    <button class="primary" data-do="commit" ${enabled(ready&&!busy)}>${mode==='both'&&!committed[1]&&cur===0&&b.p2.requestState?'P1 を確定':'行動を確定'}${icon('arrow',17)}</button></div>`;
}
// Before the first turn, show that the team is the player's to choose.
function teamStrip(){
  return `<button class="teamstrip" data-do="team" data-i="${cur}"><span class="thumbs">${b.sides[cur].pokemon.map(p=>thumb(p.species.name)).join('')}</span>
    <span class="flex"><b>手持ちを変える</b><small>好きなポケモンで組めます</small></span>${icon('chevron',16)}</button>`;
}
// The suggestion panel. Every line below is counted from the rollouts that
// engine.advise ran; nothing here is a win rate.
const troubles={miss:'が外れる',guard:'が守られる',immune:'が無効',fail:'が失敗する',flinch:'がひるむ',stuck:'が動けない'};
function reasons(entry,most){
  const n=entry.runs,s=b.sides[cur],good=[],bad=[];
  const often=c=>c===n?'毎回':`${n}回中${c}回`;
  const average=list=>list.reduce((a,x)=>a+x,0)/n;
  const add=(list,weight,text)=>list.push([weight,text]);
  for(const [side,list,verb,hurt] of [[s.foe,good,'倒す','を'],[s,bad,'倒れる','が']]){
    const key=side===s?'us':'foe';
    side.pokemon.forEach((p,k)=>{
      const seen=entry.seen.map(x=>x[key][k]);
      const ko=seen.filter(x=>x.ko).length,early=seen.filter(x=>x.early).length,loss=average(seen.map(x=>x.loss));
      const nm=name(p),pct=Math.round(Math.abs(loss)*100);
      const down=`${nm}${hurt}${early>=ko*.6?'行動前に':''}${verb}（${often(ko)}）`;
      const hit=side===s?`${nm}が平均${pct}%受ける`:`${nm}に平均${pct}%`;
      if(ko>=n/2)add(list,2+ko/n,down);
      else if(loss>=.08)add(list,1+loss+ko/n,hit+(ko?`（${verb}のは${often(ko)}）`:''));
      else if(ko)add(list,1+ko/n,down);
      if(loss<=-.08)add(side===s?good:bad,.6,`${nm}が平均${pct}%回復`);
      const ups=[],downs=[];
      for(const key of Object.keys(stat)){
        const moved=seen.filter(x=>x.boosts).map(x=>x.boosts[key]-p.boosts[key]).filter(Boolean);
        if(moved.length<n/2)continue;
        const v=Math.round(moved.reduce((a,x)=>a+x,0)/moved.length);
        if(v>0)ups.push(stat[key]+'＋'+v);else if(v<0)downs.push(stat[key]+'−'+-v);
      }
      if(ups.length===5&&new Set(ups.map(x=>x.at(-1))).size===1)ups.splice(0,5,'全能力＋'+ups[0].at(-1));
      if(ups.length)add(side===s?good:bad,1.2,`${nm}の${ups.join('・')}`);
      if(downs.length)add(side===s?bad:good,.7,`${nm}の${downs.join('・')}`);
    });
  }
  const half=key=>entry.seen.filter(x=>x[key]).length>=n/2;
  if(half('tailwind')&&!s.sideConditions.tailwind)add(good,1.4,'追い風になる');
  const room=!!b.field.getPseudoWeather('trickroom');
  if(half('trickroom')!==room)add(good,1.4,room?'トリックルームが終わる':'トリックルームになる');
  const counts={};
  for(const x of entry.seen)for(const id of x.trouble)counts[id]=(counts[id]||0)+1;
  for(const [id,c] of Object.entries(counts)){
    const [k,kind]=id.split(':'),x=entry.pair[k];
    if(c<n*.15||!x?.id||kind==='immune'&&!x.target)continue;
    add(bad,.8+c/n,(['flinch','stuck'].includes(kind)?name(s.active[k]):fmtMove(x))+troubles[kind]+`（${often(c)}）`);
  }
  const pick=list=>list.sort((a,c)=>c[0]-a[0]).slice(0,most).map(x=>x[1]).join('、');
  return [pick(good),pick(bad)];
}
function verdict(e){
  return e.gap<=Math.max(.1,e.noise)?'1位とほぼ同じ':e.gap<=.6?'1位よりやや下':'1位よりかなり下';
}
function planCard(e,k,first,label){
  const s=b.sides[cur],[good,bad]=reasons(e,first?3:2);
  const combo=e.tags.includes('combo');
  const tags=[label?`<em>${label}</em>`:k===0?'<em class="best">評価1位</em>':combo?'':`<em>${k+1}位</em>`];
  if(combo)tags.unshift('<em class="combo">チームの連携</em>');
  if(e.tags.includes('own'))tags.push('<em>いまの選択</em>');
  if(e.tags.includes('fit')&&!label)tags.push(`<em>${name(s.active[advised.picks.findIndex(Boolean)])}は選択どおり</em>`);
  // One turn does not show what a combo is for, so say what the rank covers.
  if(k)tags.push(`<span>${combo?`この1ターンだけの評価では${k+1}位`:verdict(e)}</span>`);
  return `<button class="plan" data-do="adopt" data-k="${k}"><span class="plan-tags">${tags.join('')}</span>
    ${e.pair.map((x,n)=>x.pass?'':`<span class="plan-order"><b>${name(s.active[n])}</b>${detailOrder(s,x,e.pair).replace('◆ ','テラスタルして ')}</span>`).join('')}
    ${good?`<span class="plan-good">${good}</span>`:''}${bad?`<span class="plan-bad">${bad}</span>`:''}${good||bad?'':'<span>大きな動きはない見込み</span>'}</button>`;
}
function adviceBox(){
  const s=b.sides[cur],job=advised,result=job?.result;
  // Without a scripted opening on the list, both orders are the same.
  const scripted=result?.list.find(e=>e.tags.includes('combo'));
  const select=scripted?`<select id="adviceorder" aria-label="提案の並べ方">${options(adviceModes,advice)}</select>`:'';
  const head=`<div class="command-head ${color(cur)}"><h2>${icon('sparkle')}AI提案</h2><div class="buttons">${select}<button data-do="closeadvice">${icon('back')} 自分で選ぶ</button></div></div>`;
  if(!result)return head+`<div class="center advice-wait"><p>候補の行動を試しています…</p><span class="bar"><i id="advice-progress" style="width:0%"></i></span></div>`;
  const rank=e=>result.list.indexOf(e);
  const combo=advice==='combo'&&scripted;
  const shown=[...new Set([combo,...result.list].filter(Boolean))].slice(0,3);
  const own=result.list.find(e=>e.tags.includes('own')),fit=result.list.find(e=>e.tags.includes('fit'));
  const fixed=job.picks.findIndex(Boolean);
  const more=own&&!shown.includes(own)?planCard(own,rank(own)):
    fit&&!shown.includes(fit)?planCard(fit,rank(fit),false,`${name(s.active[fixed])}の選択を残すなら`):'';
  const foe=result.replies.map(pair=>pair.map((x,k)=>x.pass?'':`${name(s.foe.active[k])} ${detailOrder(s.foe,x,pair)}`).filter(Boolean).join('、'));
  const runs=result.list[0].runs;
  return head+`<div class="plans">${shown.map((e,k)=>planCard(e,rank(e),k===0)).join('')}${more}</div>
    <div class="advice-note">${foe.length?`<p><b>${result.forced?'相手の交代':'相手の行動'}の予想</b>　${[...new Set(foe)].join('<br>または　')}</p>`:''}
    <p>${result.forced?'交代したあとの1ターンを':'この1ターンを'}${runs}回ずつ試した結果です。勝率ではありません。押すと選択に入り、確定するまで変えられます。</p></div>`;
}
function startAdvice(){
  const picks=selection.map((x,k)=>x&&!choices.every(c=>c[k].pass)?x:null);
  const key=[cur,b.turn,b.log.length,advice,picks.map(x=>x?.cmd||'')].join('|');
  view='advice';pending=[];
  if(advised?.key===key&&advised.battle===b&&advised.result){renderField();renderOrders();return;}
  const job=advised={key,battle:b,picks};
  const work=engine.advise(b,cur,teams,{picks,combo:true});
  // Work in short slices, so the page keeps scrolling and can be cancelled.
  const slice=()=>{
    if(advised!==job||view!=='advice')return;
    const until=Date.now()+14;
    let step;
    try{
      do step=work.next();while(!step.done&&Date.now()<until);
      if(step.done&&!step.value?.list.length)throw Error('試せる行動がありませんでした。');
    }catch(err){
      console.error(err);advised=null;closeAdvice();renderField();renderOrders();
      message('AI提案を作れませんでした。'+err.message);return;
    }
    if(step.done){job.result=step.value;renderOrders();return;}
    const bar=$('advice-progress');
    if(bar?.style)bar.style.width=Math.min(100,Math.round(100*step.value.done/step.value.total))+'%';
    setTimeout(slice,0);
  };
  renderField();renderOrders();
  setTimeout(slice,0);
}
function closeAdvice(){
  view=b.sides[cur].requestState==='switch'||selection[slot]?.swap?'switch':'move';
}
function render(){
  $('modes').innerHTML=modes.map(([id,sym,text])=>`<button data-do="mode" data-mode="${id}" aria-pressed="${id===mode}">${icon(sym,17)}${text}</button>`).join('');
  renderField();renderOrders();renderTeams();
}
function pickSlot(k){
  slot=k;pending=[];
  terastallize=!!selection[k]?.tera;
  view=b.sides[cur].requestState==='switch'||selection[k]?.swap?'switch':'move';
}
function setChoice(x){
  if(!x)return;
  selection[slot]=x;
  const filtered=choices.filter(c=>c[slot].cmd===x.cmd);
  const other=1-slot;
  if(filtered.every(c=>c[other].pass))selection[other]=filtered[0][other];
  if(!selection[other])pickSlot(other);
  else pickSlot(slot);
  renderField();renderOrders();
}
function nextPlayer(){
  cur=b.ended?null:[0,1].find(i=>human(i)&&b.sides[i].requestState&&!committed[i]);
  view='move';pending=[];slot=null;selection=[null,null];
  handoff=mode==='both'&&cur!=null&&cur!==lastPlayer;
  if(cur!=null){
    choices=engine.choices(b.sides[cur]);
    for(const k of [0,1])if(choices.every(pair=>pair[k].pass))selection[k]=choices[0][k];
    pickSlot(selection[0]?1:0);
    lastPlayer=cur;
  }
  render();
  if(!b.ended&&cur==null)schedule();
}
let lastPlayer=0;
function schedule(){
  clearTimeout(timer);
  if(b.ended||dialog.open||busy||cur!=null)return;
  if(mode==='auto'&&!playing)return;
  timer=setTimeout(playStep,mode==='auto'?delay:240);
}
function playStep(){
  if(b.ended||busy||dialog.open)return;
  const id=++ticket;
  busy=true;clearTimeout(timer);
  $('orders').inert=true;
  $('orders').classList.add('busy');
  setTimeout(()=>{
    if(ticket!==id)return;
    try{
      const inputs=b.sides.map((s,i)=>committed[i]||engine.decide(b,i,teams,levels[i]));
      const orders=inputs.map((pair,i)=>pair?pair.map((x,k)=>[name(b.sides[i].active[k]),detailOrder(b.sides[i],x,pair)]):[]);
      const turn=b.turn;
      if(b.sides.some(s=>s.requestState==='move'))shift=new Map(b.sides.flatMap(s=>s.pokemon.map(p=>[p,p.hp])));
      engine.resolve(b,inputs);
      record.push({turn,orders});
      readLog();
      committed=[null,null];
      if(b.ended)playing=false;
      persist();
    }catch(err){
      console.error(err);
      playing=false;
      message('行動を確定できませんでした。'+err.message);
      mode='both';
      committed=[null,null];
      for(const s of b.sides)s.clearChoice();
    }finally{
      busy=false;
      $('orders').inert=false;
      $('orders').classList.remove('busy');
    }
    nextPlayer();
  },32);
}
function stop(){
  ++ticket;busy=false;clearTimeout(timer);playing=false;
  $('orders').inert=false;$('orders').classList.remove('busy');
}
function changeMode(newMode){
  if(mode===newMode)return;
  stop();mode=newMode;committed=[null,null];lastPlayer=0;
  playing=mode==='auto'&&!b.ended;
  nextPlayer();
  persist();
}
function restart(){
  stop();
  b?.destroy();
  const seed=Array.from(crypto.getRandomValues(new Uint16Array(4)));
  b=engine.start(teams,seed);
  logIndex=0;logRows=[];logItems=[];record=[];shift=new Map();advised=null;lastPlayer=0;committed=[null,null];
  $('log').replaceChildren();
  appendLog('バトル開始','turnline');
  playing=mode==='auto';
  nextPlayer();readLog();
  persist();
}
function showInfo(i,k){
  const p=b.sides[i].pokemon[k];
  const item=teamName(Dex.items.get(p.item).name);
  const lines={
    HP:`${p.hp} / ${p.maxhp}　${statuses[p.status]||''}`,
    タイプ:p.getTypes().map(typeName).join(' / '),
    テラスタイプ:typeName(p.teraType)+(p.terastallized?'（使用中）':''),
    特性:jp(Dex.abilities.get(p.ability).name),
    持ち物:item||'なし',
    実数値:Object.entries(p.storedStats).map(([key,n])=>short[key]+' '+n).join('　'),
  };
  mount(tag(i)+' '+name(p),Object.entries(lines).map(([label,v])=>`<div class="detail-line"><span>${label}</span><b>${v}</b></div>`).join('')+
    `<div class="moves">${p.moveSlots.map(m=>`<button disabled>${chip(Dex.moves.get(m.id).type)}<span>${fmtMove(m)}<small>PP ${m.pp} / ${m.maxpp}</small></span></button>`).join('')}</div>`);
}
// Tabs of the dialog: the two teams (0 and 1) and the battle settings (2).
function setup(i=0){
  draft={teams:structuredClone(teams),manual,levels:[...levels],mode,advice};
  editing={view:'team'};
  tab=i;drawSetup();
}
const ownSide=()=>mode==='single'?manual:0;
const sideTitle=i=>draft.mode==='single'?(draft.manual===i?'自分の手持ち':'相手の手持ち'):`P${i+1} の手持ち`;
function drawSetup(){
  if(tab===2){drawSettings();return;}
  if(editing.view!=='team'){
    const [title,body,foot]=editorView();
    mount(title,body,foot,'editback');return;
  }
  const t=draft.teams[tab],sets=setsOf(t),problems=t.id==='custom'?teamProblems(sets):[];
  const markup=group=>group.map(q=>`<option value="${q.id}" ${q.id===t.id?'selected':''}>${esc(q.title)}${q.trigger?'　'+q.id:''}</option>`).join('');
  const own=[...(t.id==='custom'&&!mine.some(q=>q.key===t.key)?[t]:[]),...mine];
  const chosen=q=>q.key===t.key&&t.id==='custom'?'selected':'';
  mount('対戦の準備',tabBar()+`
    <label>チーム<select id="preset">${own.length?`<optgroup label="自分で組んだチーム">${own.map(q=>`<option value="custom:${esc(q.key||'')}" ${chosen(q)}>${esc(q.title)}</option>`).join('')}</optgroup>`:''}<optgroup label="対戦向けのチーム">${markup(roster.filter(q=>!q.trigger))}</optgroup><optgroup label="連携を試す研究チーム">${markup(roster.filter(q=>q.trigger))}</optgroup></select></label>
    <div class="row"><button class="primary" data-do="empty">${icon('edit',15)}最初から組む</button><button class="outline" data-do="random">${icon('swap',15)}おまかせ</button>${mine.some(q=>q.key===t.key&&t.key)?`<button class="outline danger" data-do="forget">${editing.sure?'本当に消す':'このチームを消す'}</button>`:''}</div>
    <p>ポケモンを押すと、入れ替えや技・持ち物の変更ができます。${t.hint?`\n${esc(t.hint)}`:''}${t.trigger&&t.order&&!t.order.startsWith('12')?' 先発を変えたので、AIの定型連携は使いません。':''}</p>
    ${teamCards(sets)}
    ${sets.length<6?`<button class="outline wide" data-do="add">＋ ポケモンを追加${sets.length<4?`（あと${4-sets.length}匹）`:'（6匹まで）'}</button>`:''}
    <div id="team-problems" role="alert">${problems.map(x=>`<p>${esc(x)}</p>`).join('')}</div>
    <details><summary>Showdown のテキストで読み込む・書き出す</summary>
      <p>英語のテキストで4〜6匹。レベル50として扱い、上から4匹を選出します。</p>
      <textarea id="paste" aria-label="Showdown テキスト" spellcheck="false">${esc(sets.length?Teams.export(sets):'')}</textarea>
      <div id="import-error" role="alert"></div>
      <button class="outline" data-do="import">この編成を読み込む</button>
    </details>`,setupFoot(problems.length));
}
const tabBar=()=>`<div class="setup-tabs">${[0,1,2].map(i=>`<button data-do="tab" data-i="${i}" aria-pressed="${i===tab}">${i<2?sideTitle(i):'対戦設定'}</button>`).join('')}</div>`;
const setupFoot=blocked=>`<button data-do="close">キャンセル</button><button class="primary" data-do="apply" ${enabled(!blocked)}>この内容で対戦開始 ${icon('arrow')}</button>`;
function drawSettings(){
  const cpu=[0,1].filter(i=>draft.mode==='auto'||draft.mode==='single'&&draft.manual!==i);
  mount('対戦の準備',tabBar()+`
    <div class="row"><label>操作モード<select id="setmode">${options(Object.fromEntries(modes.map(([k,,label])=>[k,label])),draft.mode)}</select></label>
    ${draft.mode==='single'?`<label>操作する側<select id="manual">${options({0:'P1（手前）',1:'P2（奥）'},String(draft.manual))}</select></label>`:''}</div>
    ${cpu.length?`<div class="row">${cpu.map(i=>`<label>${cpu.length>1?`P${i+1} の`:'相手の'}AIの強さ<select data-setlevel="${i}">${options(difficulty,draft.levels[i])}</select></label>`).join('')}</div>`:''}
    ${cpu.some(i=>draft.levels[i]==='combo')?'<p>「連携→上級」は、研究チームの初手は標準AIで連携を狙い、以降は上級AIで判断します。SB02・SB04は2ターン目まで連携を優先。定型連携がない場合は初手から上級です。</p>':''}
    ${cpu.length<2?`<label>AI提案の並べ方<select id="advice">${options(adviceModes,draft.advice)}</select></label>
    <p>AI提案は上級AIより多くの候補を比べ、上位を理由つきで並べます。「連携を先頭に」は、研究チームの初手だけ定型の連携を一番上に出します。</p>`:''}
    <div class="row"><button class="outline" data-do="share">共有リンクをコピー</button></div>
    <p>共有リンクを開くと、両方の手持ちと並び順、AIの設定がそのまま入ります。</p>
    <input id="share-url" aria-label="共有リンク" readonly hidden>`,setupFoot(false));
}
function help(){
  mount('遊び方',`<h3>手持ちを選ぶ</h3><p>「手持ち」から、レギュレーションHで使えるポケモンを自由に選べます。選ぶとよく使われる技・持ち物・努力値が入り、どれも変えられます。登録は4〜6匹で、上の4匹が出場します。組んだチームはこの端末に残ります。用意されたチームを1匹だけ変えることもできますが、変えると定型の連携は使わなくなります。</p>
    <h3>行動を決める</h3><p>技を選び、攻撃する相手か味方をクリックします。2匹の行動を決めたら「行動を確定」。テラスタルは技を選ぶ前に指定します。技の下の数字は、相手の最大HPに対するダメージの目安です。左右は相手の並び順で、急所と命中率は含みません。場の駒やチームの名前から個体情報を確認できます。</p>
    <h3>AI提案</h3><p>候補の行動を、予想した相手の行動に対して乱数を変えながら1ターン試し、上位と理由を並べます。先に自分の行動を選んでおくと、それも一緒に比べます。押した案は選択に入るだけで、「行動を確定」までは変えられます。</p><p>見ているのは、個体情報の画面で確認できる両側の技・持ち物・能力と、現在の盤面です。相手が入力した行動、実際の乱数、ねむりやこんらんが何ターン続くかは使いません。先の展開までは読まないので、数ターンかけて効く手は低めに出ます。</p>
    <h3>操作モード</h3><p>片側手動は「対戦設定」で P1 と P2 を選択できます。両側手動は同じ端末で交互に入力します。全自動では一時停止・1手送りができます。途中でモードを切り替えると未解決の指示はリセットされます。</p>
    <h3>上級AIの読み方</h3><p>両側の編成と盤面を参照し、候補の行動を別の乱数で1ターン先まで試します。プレイヤーが入力した行動は参照しません。CPUの強さは対戦設定で選べます。</p>
    <h3>連携→上級</h3><p>研究チームの初手は標準AIの定型連携を使い、次のターンから上級AIが判断します。SB02・SB04は2ターン目のシンプルビームまで連携を優先します。先発を変更した場合や定型連携のないチームは最初から上級です。</p>
    <h3>今回の編成</h3>${teams.map((t,i)=>`<p>${tag(i)} ${esc(t.title)}　${esc(t.hint||'技や持ち物は対戦チームの名前から確認できます。')}</p>`).join('')}
    <h3>ローカル動作</h3><p>SV レギュレーションH。計算はすべて端末内で行い、編成や対戦ログは送信しません。設定・編成・対戦はこの端末のブラウザーに保存され、再読み込みしても続きから再開します。「対戦設定」の「共有リンクをコピー」で、同じ編成と設定を開くリンクを作れます。</p>
    ${location.protocol==='file:'||typeof offlineHTML==='undefined'?'':`<button class="outline" data-do="offline">${icon('download')}オフライン版を保存</button>`}`);
}
// Produce a single local HTML file from the same static assets served by Pages.
async function offline(){
  const parts=await Promise.all(offlineHTML.files.map(async file=>{
    const res=await fetch(file);if(!res.ok)throw Error(file);return res.text();
  }));
  download('PokeBot.html',offlineHTML(parts),'text/html');
}
function apply(){
  // The team on the other tab may still be unfinished.
  const bad=draft.teams.findIndex(t=>t.id==='custom'&&teamProblems(setsOf(t)).length);
  if(bad>=0){
    tab=bad;show('team',{top:0});message(sideTitle(bad)+'を直すと対戦を始められます。');return;
  }
  editing.kept=false;
  teams=draft.teams;manual=draft.manual;mode=draft.mode;levels=draft.levels;advice=draft.advice;
  dialog.close();restart();
}
function handle(key,d){
  const i=Number(d.i),k=Number(d.k);
  if(busy&&key!=='restart')return;
  if(dialog.open&&draft&&teamAction(key,d))return;
  switch(key){
    case 'mode':changeMode(d.mode);return;
    case 'restart':
      if(record.length&&!b.ended)mount('対戦をやり直す',`<p>現在の対戦を終了し、同じ編成で最初から対戦します。</p><div class="actions"><button data-do="close">続ける</button><button class="primary" data-do="again">再戦する</button></div>`);
      else restart();
      return;
    case 'again':dialog.close();restart();return;
    case 'help':help();return;
    case 'close':dialog.close();return;
    case 'offline':offline().catch(()=>message('保存できませんでした。通信環境を確認してください。'));return;
    case 'download':download('PokeBot-log.txt',[...teams.map((t,i)=>'P'+(i+1)+' '+t.title),...logRows].join('\n'));return;
    case 'setup':setup(d.i==null?2:i);return;
    case 'team':setup(d.i==null?ownSide():i);return;
    case 'tab':tab=i;show('team',{top:0});return;
    case 'up':case 'down':{
      const t=draft.teams[tab],a=[...(t.order||Teams.unpack(t.packed).map((_,n)=>n+1).join(''))],j=k+(key==='up'?-1:1);
      [a[k],a[j]]=[a[j],a[k]];t.order=a.join('');if(t.key)keepTeam(t,true);drawSetup();return;
    }
    case 'random':{
      const list=roster.filter(t=>t.id!==draft.teams[tab].id&&!t.trigger);
      draft.teams[tab]=structuredClone(list[Math.floor(Math.random()*list.length)]);drawSetup();return;
    }
    case 'import':
      try{
        const t=engine.custom($('paste').value);
        draft.teams[tab]=t;changeTeam(()=>{});show('team',{top:0});
      }catch(e){$('import-error').textContent=e.problems?explain(e.problems).join('\n'):e.message;}
      return;
    case 'apply':apply();return;
    case 'share':{
      const broken=draft.teams.findIndex(t=>t.id==='custom'&&teamProblems(setsOf(t)).length);
      if(broken>=0){message(sideTitle(broken)+'を完成させると共有できます。');return;}
      const url=shareLink(draft.teams,draft.levels[0]==='combo'?'combo':'',draft.mode);
      const field=$('share-url');
      field.value=url;field.hidden=false;
      Promise.resolve(globalThis.navigator?.clipboard?.writeText(url))
        .then(()=>message('共有リンクをコピーしました。'),()=>message('下のリンクをコピーしてください。'));
      return;
    }
    case 'info':showInfo(i,k);return;
    case 'ready':handoff=false;break;
    case 'play':playing=!playing;schedule();break;
    case 'step':playing=false;playStep();break;
    case 'clear':nextPlayer();return;
    case 'slot':pickSlot(k);break;
    case 'tera':terastallize=!terastallize;selection[slot]=null;break;
    case 'switch':view='switch';break;
    case 'cancel':view='move';pending=[];break;
    case 'move':{
      pending=available().filter(x=>x.id===d.id&&!!x.tera===terastallize);
      if(pending.length===1){setChoice(pending[0]);return;}
      view='target';break;
    }
    case 'pass':setChoice(available().find(x=>x.pass));return;
    case 'swap':setChoice(available().find(x=>x.swap===k));return;
    case 'target':setChoice(pending.find(x=>x.target===Number(d.loc)));return;
    case 'suggest':startAdvice();return;
    case 'closeadvice':closeAdvice();break;
    case 'adopt':
      if(!advised?.result)return;
      selection=[...advised.result.list[k].pair];
      pickSlot(selection[0].pass?1:0);break;
    case 'commit':
      if(!selection.every(Boolean))return;
      committed[cur]=[...selection];
      if(b.sides.every((s,n)=>!s.requestState||!human(n)||committed[n]))playStep();
      else nextPlayer();
      return;
    default:return;
  }
  renderField();renderOrders();
  // The suggestion list is taller than the panel that replaces it.
  if(key==='adopt'||key==='closeadvice')$('orders').scrollIntoView?.({block:'nearest'});
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-do]');
  if(button&&!button.disabled)handle(button.dataset.do,button.dataset);
});
document.addEventListener('change',({target:t})=>{
  if(dialog.open&&draft&&teamChange(t))return;
  if(t.dataset.level!=null){levels[+t.dataset.level]=t.value;persist();return;}
  if(t.id==='adviceorder'){advice=t.value;persist();startAdvice();return;}
  if(t.id==='delay'){delay=Number(t.value);schedule();return;}
  if(t.id==='manual')draft.manual=+t.value;
  else if(t.id==='setmode')draft.mode=t.value;
  else if(t.id==='advice')draft.advice=t.value;
  else if(t.dataset.setlevel!=null)draft.levels[+t.dataset.setlevel]=t.value;
  else if(t.id==='preset'){
    const own=t.value.startsWith('custom:')&&mine.find(q=>q.key===t.value.slice(7));
    const next=own||roster.find(p=>p.id===t.value);
    if(next)draft.teams[tab]=structuredClone(next);
    editing.sure=false;
  }
  else return;
  drawSetup();
});
document.addEventListener('input',({target:t})=>{if(dialog.open&&draft)teamInput(t);});
// Without a connection the small images are dropped and the type emblem shows.
document.addEventListener('error',({target:t})=>{if(t.classList?.contains('mini'))t.remove();},true);
// The back gesture on phones leaves a list before it leaves the dialog.
dialog.addEventListener('cancel',event=>{
  if(!draft||tab===2||editing.view==='team')return;
  event.preventDefault();teamAction('editback',{});
});
dialog.addEventListener('close',()=>{
  if(draft&&editing.kept)message('組んだ手持ちは「自分で組んだチーム」に残しました。');
  draft=null;editing={view:'team'};
  schedule();
});
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
boot();
if(linkError)message(linkError);
