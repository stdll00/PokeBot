'use strict';
// The battle log in Japanese. Loaded before ui.js, whose names it uses.
// Showdown writes "special attack −2" without the stage that this leaves, and
// a disguised Pokémon under its false name. So while the simulator runs, keep
// what it held as it wrote each line, and tell the log from that.
const told=new Map();
const standing=battle=>(battle.sides||[]).map(s=>(s?.active||[]).map(p=>p&&{p,name:name(p),boosts:{...p.boosts}}));
function watching(run){
  const proto=PokeCore.Battle.prototype,{add,addMove}=proto,hp=new Map();
  const changes=battle=>{
    const out=new Map();
    for(const p of (battle.sides||[]).flatMap(s=>s?.pokemon||[])){
      if(hp.has(p)&&hp.get(p)!==p.hp)out.set(p,p.hp-hp.get(p));
      hp.set(p,p.hp);
    }
    return out;
  };
  const keep=write=>function(...parts){
    const from=this.log.length;
    write.apply(this,parts);
    const now={active:standing(this),change:changes(this)};
    // Lines with exact HP come through here twice; the inner call is the first.
    for(let i=from;i<this.log.length;i++)if(!told.has(i))told.set(i,now);
  };
  if(b)changes(b);
  proto.add=keep(add);proto.addMove=keep(addMove);
  try{return run();}finally{proto.add=add;proto.addMove=addMove;}
}
const stage=n=>n>0?'＋'+n:n<0?'−'+-n:'0';
const plain=text=>text.replace(/^(move|item|ability|pokemon): ?/,'');
const effects={brn:'やけど',psn:'どく',tox:'もうどく',recoil:'反動',confusion:'こんらん',sandstorm:'砂嵐',drain:'吸収',highjumpkick:'外した反動',
  mimikyubusted:'ばけのかわ',healblock:'かいふくふうじ',magnetrise:'でんじふゆう',trapped:'にげられない',partiallytrapped:'バインド',
  grassyterrain:'グラスフィールド',electricterrain:'エレキフィールド',psychicterrain:'サイコフィールド',mistyterrain:'ミストフィールド',tailwind:'追い風'};
const effect=text=>effects[toID(plain(text))]||(text.startsWith('item: ')?teamName(plain(text)):jp(plain(text)));
const statNamesEn={attack:'atk',defense:'def',accuracy:'accuracy'};
// Lines that carry nothing for a reader, or that the next line repeats.
const quiet=new Set(['','t:','gametype','player','teamsize','gen','tier','rule','clearpoke','poke','teampreview','start','upkeep','uhtml','uhtmlchange',
  '-anim','-hint','-mustrecharge','replace','debug','request','inactive','inactiveoff','-center','-notarget']);
// One line of the log as {side,html,minor}, or null when there is nothing to say.
function tell(line,now,last){
  const [,event,w='',v='',n='',...more]=line.split('|');
  const tags={};
  for(const part of [v,n,...more]){const m=/^\[(\w+)\] ?(.*)$/.exec(part);if(m)tags[m[1]]=m[2];}
  const i=/^p[12]/.test(w)?sideOf(w):last;
  const seat=id=>/^p[12][ab]/.test(id)?now.active[sideOf(id)]?.[id[2]==='b'?1:0]:null;
  // A Pokémon in reserve has no seat letter: "p1: Name".
  const monOf=id=>seat(id)?.p||b.sides[sideOf(id)].pokemon.find(p=>p.name===id.slice(4));
  const nameOf=id=>seat(id)?.name||subject(id);
  const who=`<strong>${nameOf(w)}</strong>`,whom=nameOf(w);
  const from=tags.from?effect(tags.from):'',by=from?`（${from}）`:'';
  const kind=plain(v),minor=html=>({side:i,html,minor:true}),major=html=>({side:i,html});
  switch(event){
    case 'switch':case 'drag':{
      const shown=subject(w),real=nameOf(w),mask=seat(w)&&seat(w).p.illusion?`（見た目は ${shown}）`:'';
      return major(`P${i+1} は <strong>${real}</strong> を繰り出した！${mask}${tags.from==='Baton Pass'?'　能力変化を引き継いだ。':''}`);
    }
    case 'move':{
      const aim=/^p[12]/.test(n)&&n!==w&&!('spread' in tags)?` → ${sideOf(n)===i?'味方の':''}${nameOf(n)}`:'';
      return major(`${who} の <b>${jp(v)}</b>！${aim}${/^(ability|move): /.test(tags.from||'')?by:''}`);
    }
    case '-damage':case '-heal':{
      const left='HP '+esc(v.split(' ')[0]),amount=Math.abs(now.change?.get(monOf(w))||0);
      if(event==='-heal')return minor(`${whom} が${amount?' '+amount:''} 回復${by}　${left}`);
      return minor(`${whom} に${amount?' '+amount+' の':''}ダメージ${by}　${left}`);
    }
    case '-sethp':return minor(`${whom} の HP が ${esc(v.split(' ')[0])} になった${by}`);
    case 'faint':return major(who+' は倒れた。');
    case '-terastallize':return major(who+` が ${typeName(v)}テラスタル！`);
    case '-boost':case '-unboost':{
      const up=event==='-boost',by_=Number(n),end=seat(w)?.boosts[v]??0;
      if(!by_)return minor(`${whom} の ${stat[v]} はもう${up?'上がらない':'下がらない'}（${stage(end)}）`);
      return minor(`${whom} の ${stat[v]} が${by_>1?` ${by_} 段階`:''}${up?'上がった':'下がった'}（${stage(end-(up?by_:-by_))} → ${stage(end)}）${from?'　'+from:''}`);
    }
    case '-setboost':return minor(`${whom} の ${stat[v]} が最大まで上がった（${stage(Number(n))}）`);
    case '-clearallboost':return minor('場の全員の能力変化が元に戻った');
    case '-clearboost':return minor(whom+' の能力変化が元に戻った');
    case '-clearnegativeboost':return minor(whom+' の下がった能力が元に戻った');
    case '-clearpositiveboost':return minor(whom+' の上がった能力が元に戻った');
    case '-invertboost':return minor(`${whom} の能力変化が逆になった（${stages(seat(w))}）`);
    case '-swapboost':return minor(`${whom}（${stages(seat(w))}）と ${nameOf(v)}（${stages(seat(v))}）が能力変化を入れ替えた`);
    case '-copyboost':return major(`${who} が ${nameOf(v)} の能力変化をコピー！（${stages(seat(w))}）`);
    // Weather set by an ability carries [from] and [of]; only per-turn upkeep repeats.
    case '-weather':return v==='[upkeep]'?null:major(w==='none'?'天候が元に戻った':`天候が ${weather(w)} になった。`);
    case '-fieldstart':return major(effect(w)+' が始まった。');
    case '-fieldend':return major(effect(w)+' が終わった。');
    case '-fieldactivate':return major(w.includes('Perish Song')?'ほろびのうたが響いた。3ターン後に倒れる。':effect(w)+' の効果が全員に出た。');
    case '-sidestart':return major(`P${i+1} の `+(sideNames[toID(kind)]||effect(v))+' が始まった。');
    case '-sideend':return 'silent' in tags?null:major(`P${i+1} の `+(sideNames[toID(kind)]||effect(v))+' が終わった。'+by);
    case '-swapsideconditions':return major('P1 と P2 の場の効果が入れ替わった。');
    case '-enditem':return usedItem();
    case '-item':
      if(tags.from==='ability: Frisk')return major(who+` の持ち物は ${teamName(v)}（おみとおし）`);
      if(kind==='Air Balloon'&&!tags.from)return major(who+' は ふうせん で浮いている。');
      return major(who+` は ${teamName(v)} を手に入れた。`+by);
    case '-ability':return major(from?who+` の特性が ${jp(v)} になった。`+by:who+` の ${jp(v)}！`);
    case '-endability':return major(who+(v&&!v.startsWith('[')?` の ${jp(v)} が消えた。`:' の特性が消えた。'));
    case '-status':return major(who+` は ${statuses[v]||esc(v)} になった。`+by);
    case '-curestatus':return major(who+` の ${statuses[v]||esc(v)} が治った。`);
    case '-cureteam':return major(who+' の味方の状態異常が治った。');
    case '-activate':return activated();
    case '-block':return major(who+` には効かない。（${effect(v)}）`);
    case '-start':return started();
    case '-end':return ended();
    case '-singleturn':
      if(kind==='Helping Hand')return minor(whom+' は てだすけ を受けた。');
      if(kind==='Instruct')return minor(whom+' は さいはい でもう一度動く。');
      // The line before already says "Protect!"; say what it does instead.
      if(kind==='Protect')return minor(whom+' は守りの体勢に入った。');
      if(kind==='Endure')return minor(whom+' はこらえる体勢に入った。');
      if(['Wide Guard','Quick Guard'].includes(kind))return minor(`P${i+1} の2匹が ${jp(kind)} で守られている。`);
      if(['Follow Me','Rage Powder'].includes(kind))return minor(whom+' に攻撃が集まるようになった。');
      return kind==='Roost'?null:minor(who+' の '+jp(kind)+'！');
    case '-singlemove':return 'silent' in tags?null:minor(who+' の '+jp(kind)+'！');
    case '-hitcount':return minor(`${esc(v)} 回当たった！`);
    case '-prepare':return major(who+` は ${jp(v)} の準備をしている。`);
    case '-formechange':case 'detailschange':return minor(whom+' のすがたが変わった。');
    case '-transform':return major(who+` は ${nameOf(v)} に変身した！`);
    case 'swap':return major(who+' は味方と場所を入れ替わった。'+by);
    case '-waiting':return major(who+` は ${nameOf(v)} の技を待っている。`);
    case '-combine':return minor('2つの技が合わさった！');
    case '-nothing':return minor('しかし何も起こらなかった');
    case '-ohko':return minor('一撃必殺！');
    case '-crit':return minor(whom+' の急所に当たった！');
    case '-supereffective':return minor(whom+' に効果は抜群！');
    case '-resisted':return minor(whom+' に効果はいまひとつ…');
    case '-immune':return minor(whom+' には効果がない！'+by);
    case '-miss':return minor(/^p[12]/.test(v)?nameOf(v)+' には当たらなかった':whom+' の攻撃は外れた');
    case '-fail':return failed();
    case 'cant':return major(who+stuck());
    case 'win':return major(esc(w)+' の勝利！');
    case 'tie':return major('引き分け');
    default:return null;
  }
  function usedItem(){
    const item=teamName(v);
    if('silent' in tags)return null;
    if(tags.from==='gem')return major(who+` の ${item} が技を強めた。`);
    if(tags.from==='stealeat')return major(who+` の ${item} が食べられた。（${effect(tags.move)}）`);
    if(tags.from==='move: Fling')return major(who+` は ${item} を投げつけた。`);
    if(tags.from)return major(who+` は ${item} を失った。`+by);
    if('eat' in tags)return major(who+` は ${item} を食べた。`);
    if('weaken' in tags)return major(who+` の ${item} がダメージを弱めた。`);
    if(kind==='Air Balloon')return major(who+' の ふうせん が割れた。');
    return major(who+` が ${item} を消費した。`);
  }
  function activated(){
    if(v==='ability: Symbiosis')return major(who+' のきょうせい！ '+nameOf(tags.of)+' に '+teamName(n)+' を渡した。');
    if(v==='ability: Commander')return major(who+' のしれいとう！ ヘイラッシャと合体！');
    if(v==='confusion')return major(who+' はこんらんしている。');
    if(v==='trapped')return major(who+' は逃げられなくなった。');
    if(v.startsWith('ability: '))return major(who+` の ${jp(kind)}！`);
    if(v.startsWith('item: '))return major(who+` の ${teamName(kind)} が発動した。`);
    switch(kind){
      case 'Protect':case 'Max Guard':return major(who+' は攻撃から身を守った！');
      case 'Wide Guard':case 'Quick Guard':case 'Mat Block':case 'Crafty Shield':case 'Safeguard':case 'Mist':
      case 'Psychic Terrain':case 'Misty Terrain':case 'Electric Terrain':return major(who+` は ${effect(v)} に守られた！`);
      case 'Endure':return major(who+' は攻撃をこらえた！');
      case 'Substitute':return major(who+' の みがわり が代わりに受けた。');
      case 'Trick':case 'Switcheroo':return major(`${who} と ${nameOf(tags.of)} の持ち物が入れ替わった。`);
      case 'Skill Swap':return major(`${who} と ${nameOf(tags.of)} の特性が入れ替わった。`);
      case 'Struggle':return major(who+' は出せる技がない！');
      case 'Attract':return major(who+` は ${nameOf(tags.of)} にメロメロだ。`);
      case 'Destiny Bond':return major(who+' は相手をみちづれにした！');
      case 'Poltergeist':return major(who+` に ${teamName(n)} が襲いかかる！`);
      case 'Fire Spin':case 'Infestation':case 'Sand Tomb':case 'Whirlpool':case 'Wrap':case 'Bind':case 'Clamp':case 'Magma Storm':case 'Snap Trap':case 'Thunder Cage':
        return major(who+` は ${jp(kind)} に閉じ込められた。`);
      case 'After You':return major(who+' はすぐに動く。（おさきにどうぞ）');
      case 'Quash':return major(who+' は後回しにされた。（さきおくり）');
      case 'Feint':case 'Phantom Force':case 'Shadow Force':case 'Hyperspace Hole':return major(who+' の守りが解かれた！');
      case 'Eerie Spell':case 'Spite':return major(who+` の ${jp(n)} の PP が ${esc(more[0]||'')} 減った。`);
      default:return major(who+` に ${effect(v)} の効果が出た。`);
    }
  }
  function started(){
    if(/^perish\d/.test(v))return major(who+' のほろびのカウント '+esc(v.at(-1)));
    if(/^stockpile\d/.test(v))return major(who+' は たくわえた。（'+esc(v.at(-1))+'回目）');
    if(/^(protosynthesis|quarkdrive)/.test(v))return major(who+` の ${stat[v.replace(/^(protosynthesis|quarkdrive)/,'')]} が高まった！`);
    if('silent' in tags&&kind!=='Throat Chop'||'upkeep' in tags)return null;
    if(kind==='typechange'||kind==='typeadd'){
      const list=(n.startsWith('[')?seat(w)?.p.getTypes().join('/')||'':n).split('/').filter(t=>types[t]).map(typeName).join('・');
      return major(who+(kind==='typeadd'?` に ${list}タイプ が加わった。`:list?` のタイプが ${list} になった。`:' のタイプがなくなった。')+by);
    }
    if(kind==='Throat Chop')return major(who+' は音の技を出せなくなった。（じごくづき）');
    if(v.startsWith('ability: '))return major(who+' の '+jp(kind)+'！');
    switch(kind){
      case 'confusion':return major(who+' は混乱した。'+('fatigue' in tags?'（暴れ疲れ）':by));
      case 'Substitute':return major(who+' はみがわりを出した。'+by);
      case 'Encore':return major(who+' はアンコールを受けた。同じ技しか出せない。');
      case 'Taunt':return major(who+' は挑発に乗った。攻撃技しか出せない。');
      case 'Disable':return major(who+` の ${jp(n)} が使えなくなった。`+by);
      case 'Yawn':return major(who+' は眠気を誘われた。');
      case 'Leech Seed':return major(who+' に やどりぎのタネ が植えられた。');
      case 'Heal Block':return major(who+' は回復できなくなった。');
      case 'Imprison':return major(who+' は ふういん を使った。相手は同じ技を出せない。');
      case 'Attract':return major(who+' はメロメロになった。'+by);
      case 'Focus Energy':case 'Dragon Cheer':return major(who+' は急所に当てやすくなった。');
      case 'Charge':return major(who+' は充電した。次のでんき技が強くなる。'+by);
      case 'Uproar':return major(who+' は騒ぎ始めた。');
      case 'Smack Down':return major(who+' は地面に落ちた。');
      case 'Future Sight':case 'Doom Desire':return major(who+` は ${jp(kind)} を使った。`);
      default:return major(who+` は ${effect(v)} の状態になった。`+by);
    }
  }
  function ended(){
    if(kind==='Illusion')return major('化けていたのは '+who+' だった！');
    if(v.startsWith('ability: '))return major(jp(kind)+' の効果が切れた。');
    if(kind==='Throat Chop')return major(who+' は音の技をまた出せる。');
    if('silent' in tags)return null;
    switch(kind){
      case 'confusion':return major(who+' の混乱が解けた。');
      case 'Substitute':return major(who+' のみがわりが消えた。');
      case 'Future Sight':case 'Doom Desire':return major(who+` に ${jp(kind)} の攻撃が届いた！`);
      case 'Uproar':return major(who+' は静かになった。');
      default:return major(who+` の ${effect(v)} の効果が切れた。`);
    }
  }
  function failed(){
    if(v==='unboost'){
      const key=statNamesEn[toID(n)]||toID(n);
      return minor(`${whom} の ${stat[key]||'能力'} は下がらない${by}`);
    }
    if(tags.from==='Uproar')return minor(whom+' は騒がしくて眠れない');
    if(statuses[v])return minor(`${whom} はすでに ${statuses[v]} になっている`);
    if(v==='heal')return minor(whom+' は回復できなかった');
    if('weak' in tags)return minor('HP が足りず技が失敗した');
    return minor('技が失敗した'+by);
  }
  function stuck(){
    const cant={flinch:' はひるんだ！',par:' はしびれて動けない！',slp:' は眠っている。',frz:' は凍って動けない！',recharge:' は反動で動けない！',nopp:' は PP が足りない！',
      attract:' はメロメロで動けない！',focuspunch:' は集中が途切れて動けない！',shelltrap:' は罠が動かず不発だった！'}[toID(kind)];
    if(cant)return cant;
    if(kind==='Truant')return ' はなまけている。';
    if(v.startsWith('ability: ')&&tags.of)return ` の ${jp(kind)}！ ${nameOf(tags.of)} は ${jp(n)} を出せない。`;
    return ` は${n&&!n.startsWith('[')?` ${jp(n)} を出せない！`:'動けない！'}（${effect(v)}）`;
  }
}
const stages=seat=>Object.entries(seat?.boosts||{}).filter(([,x])=>x).map(([key,x])=>stat[key]+stage(x)).join('・')||'能力変化なし';
function readLog(){
  const log=$('log');
  for(;logIndex<b.log.length;logIndex++){
    let line=b.log[logIndex];
    // Split requests contain exact HP and the public percentage twice.
    let at=logIndex;
    if(line.startsWith('|split|')){line=b.log[++at];logIndex+=2;}
    const now=told.get(at)||{active:standing(b)};
    const [,event,w='']=line.split('|');
    if(event==='turn'){appendLog('TURN '+String(w).padStart(2,'0'),'turnline');continue;}
    if(event==='move')lastSide=sideOf(w);
    const said=quiet.has(event)?null:tell(line,now,lastSide);
    if(said)appendLog(said.html,'event '+color(said.side)+(said.minor?' muted':''));
  }
  told.clear();
  log.scrollTop=log.scrollHeight;
}
