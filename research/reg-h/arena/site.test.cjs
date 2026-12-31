'use strict';
// Check the built site in docs/ as a browser loads it: the bundled engine,
// roster and UI scripts, with no npm packages and a minimal DOM.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const docs=path.resolve(__dirname,'../../../docs');
const html=fs.readFileSync(path.join(docs,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m=>m[1]);
function element(){
  return {children:[],hidden:false,inert:false,dataset:{},open:false,scrollTop:0,scrollHeight:0,html:'',
    classList:{add(){},remove(){}},
    set innerHTML(v){this.html=v;}, get innerHTML(){return this.html;},
    get textContent(){return this.text??this.html.replace(/<[^>]*>/g,'');}, set textContent(v){this.text=v;},
    append(child){this.children.push(child);}, replaceChildren(){this.children=[];},
    showModal(){this.open=true;}, close(){this.open=false;},
    addEventListener(){}, insertAdjacentHTML(){}};
}
function storage(){
  const data=new Map();
  return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
function page(search,localStorage=storage(),extra={}){
  const els={},errors=[];
  const document={getElementById:id=>els[id]||(els[id]=element()),createElement:element,
    querySelectorAll:()=>[],addEventListener(){}};
  const context=vm.createContext({document,setTimeout,clearTimeout,structuredClone,crypto,URLSearchParams,URL,Blob,
    TextEncoder,TextDecoder,btoa,atob,localStorage,
    location:{search,protocol:'https:',origin:'https://stdll00.github.io',pathname:'/PokeBot/'},
    console:{...console,error:e=>errors.push(e)},...extra});
  for(const src of scripts)vm.runInContext(fs.readFileSync(path.join(docs,src),'utf8'),context,{filename:src});
  return {els,errors,localStorage,run:code=>vm.runInContext(code,context)};
}
test('index.html loads every script that the offline build embeds',()=>{
  const offline=require(path.join(docs,'offline.js'));
  // offline.js builds the download itself and is not embedded in it.
  assert.deepEqual(scripts.filter(f=>f!=='offline.js'),offline.files.filter(f=>f.endsWith('.js')));
  for(const src of scripts)assert.ok(fs.existsSync(path.join(docs,src)),src);
});
test('the bundled engine plays every preset against the default opponent',()=>{
  const {run}=page('');
  const result=run(`(()=>{
    const engine=createArena(PokeCore),rain=Roster.roster.find(t=>t.id==='rain'),out=[];
    for(const [i,t] of Roster.roster.entries()){
      const teams=[t,rain],b=engine.start(teams,[i,1,2,3]);
      for(let turn=0;turn<3&&!b.ended;turn++)engine.resolve(b,[0,1].map(n=>engine.decide(b,n,teams,'normal')));
      out.push(b.turn);b.destroy();
    }
    return out;
  })()`);
  assert.equal(result.length,54);
  assert.ok(result.every(turn=>turn>=2));
});
test('an automatic battle in the page runs to the end and logs ability weather',async()=>{
  const {els,errors,run}=page('?mode=auto&team=sun&opponent=rain');
  for(let n=0;n<200&&!run('b.ended');n++){
    run(`handle('step',{})`);
    await new Promise(resolve=>setTimeout(resolve,60));
  }
  assert.deepEqual(errors,[]);
  assert.ok(run('b.ended'));
  const log=els.log.children.map(row=>row.textContent);
  assert.ok(log.includes('天候が 雨 になった。'),'rain from Drizzle');
  assert.ok(log.includes('天候が 晴れ になった。'),'sun from Drought');
  assert.ok(log.some(row=>row.endsWith('の勝利！')||row==='引き分け'));
});

async function steps(run,n){
  for(let i=0;i<n&&!run('b.ended');i++){
    run(`handle('step',{})`);
    await new Promise(resolve=>setTimeout(resolve,60));
  }
}
test('a reload continues the saved battle with its log and settings',async()=>{
  const first=page('?mode=auto&team=sun&opponent=rain');
  await steps(first.run,3);
  const turn=first.run('b.turn'),rows=first.els.log.children.length;
  assert.ok(turn>=3);
  const again=page('',first.localStorage);
  assert.deepEqual(again.errors,[]);
  assert.equal(again.run('b.turn'),turn);
  assert.equal(again.run('teams.map(t=>t.id).join()'),'sun,rain');
  assert.equal(again.run('mode'),'auto');
  assert.equal(again.els.log.children.length,rows);
  assert.match(again.els.toast.textContent,/続きから再開/);
  await steps(again.run,2);
  assert.ok(again.run('b.turn')>turn||again.run('b.ended'));
  assert.deepEqual(again.errors,[]);
  // A link starts the battle it names instead of the saved one.
  const linked=page('?team=rain&opponent=sun',first.localStorage);
  assert.equal(linked.run('teams.map(t=>t.id).join()'),'rain,sun');
  assert.equal(linked.run('b.turn'),1);
});
test('a shared link reopens a custom team in its order',()=>{
  const {run,els}=page('');
  run(`setup(0);
    const text=Teams.export(Teams.unpack(Roster.roster.find(t=>t.id==='rain').packed));
    draft.teams[0]=engine.custom(text);draft.teams[0].order='2143';
    draft.teams[1]=structuredClone(Roster.roster.find(t=>t.id==='sun'));draft.advice='combo';
    handle('share',{});`);
  const url=new URL(els['share-url'].value);
  assert.equal(url.origin+url.pathname,'https://stdll00.github.io/PokeBot/');
  assert.equal(url.searchParams.get('team'),'custom');
  assert.equal(url.searchParams.get('ai'),'combo');
  const opened=page(url.search);
  assert.deepEqual(opened.errors,[]);
  assert.equal(opened.run('teams[0].order'),'2143');
  assert.equal(opened.run('teams[0].packed'),run('draft.teams[0].packed'));
  assert.equal(opened.run('teams[1].id'),'sun');
  assert.equal(opened.run('levels[0]'),'combo');
  assert.equal(opened.run('b.p1.active[0].species.id'),run('Teams.unpack(draft.teams[0].packed)[1].species.toLowerCase()'));
  const broken=page('?team=custom&teamData=bm90LWEtdGVhbQ');
  assert.equal(broken.run('teams[0].id'),Roster_first(broken.run));
  assert.match(broken.els.toast.textContent,/読み込めませんでした/);
});
function Roster_first(run){return run('Roster.roster[0].id');}
test('the log shows multi-hit counts, charging, White Herb, removed abilities and ended effects',()=>{
  const {run,els}=page('?team=sun&opponent=rain');
  const before=els.log.children.length;
  run(`{
    const a='p1a: '+b.p1.active[0].name,c='p2a: '+b.p2.active[0].name;
    b.log.push('|-hitcount|'+a+'|5','|-prepare|'+c+'|Electro Shot','|-clearnegativeboost|'+a+'|[silent]',
      '|-endability|'+c+'|Torrent|[from] move: Simple Beam','|-end|'+a+'|confusion','|-end|'+c+'|ability: Neutralizing Gas');
    readLog();
  }`);
  const rows=els.log.children.slice(before).map(row=>row.textContent);
  const [p1,p2]=[run(`subject('p1a: '+b.p1.active[0].name)`),run(`subject('p2a: '+b.p2.active[0].name)`)];
  assert.deepEqual(rows,['5 回当たった！',`${p2} は エレクトロビーム の準備をしている。`,`${p1} の下がった能力が元に戻った`,
    `${p2} の げきりゅう が消えた。`,`${p1} の混乱が解けた。`,'かがくへんかガス の効果が切れた。']);
});
test('a new battle replaces the saved log instead of adding to it',async()=>{
  const first=page('?mode=auto&team=sun&opponent=rain');
  await steps(first.run,2);
  first.run(`restart()`);
  const rows=first.els.log.children.length;
  const again=page('',first.localStorage);
  assert.equal(again.els.log.children.length,rows);
  assert.equal(again.els.log.children.filter(row=>row.textContent==='バトル開始').length,1);
});
test('damaged saved data still starts a battle',()=>{
  for(const value of ['{broken','null','[]','{"battle":{"bad":1},"log":"x"}','{"teams":[{"id":"x"},{}],"battle":null}',
    '{"teams":"sun","levels":3,"mode":{},"battle":null}']){
    const storage=storage_with(value);
    const {run}=page('',storage);
    assert.ok(run('b&&b.turn>=1&&!b.ended'),value);
    assert.equal(run('b.sides.length'),2,value);
  }
});
function storage_with(value){
  const data=new Map([['pokebot:v1',value]]);
  return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
test('a cut-off link explains itself in Japanese',()=>{
  const {run,els}=page('?team=custom&teamData=%%not-base64!!');
  assert.equal(run('teams[0].id'),run('Roster.roster[0].id'));
  assert.match(els.toast.textContent,/途中で切れていないか/);
});

// A stand-in for the browser's Image that loads or fails on demand.
function images(outcome){
  const made=[];
  class Image{set src(url){this.url=url;made.push(this);setTimeout(()=>outcome(url)?this.onload?.():this.onerror?.(),0);}}
  return {Image,made};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
test('battle tokens show the PokeAPI image once it loads, and the emblem until then',async()=>{
  const {Image,made}=images(()=>true);
  const {els,run}=page('?team=sun&opponent=rain',storage(),{Image});
  assert.doesNotMatch(els.arena.innerHTML,/class="sprite"/);
  await tick();
  const urls=[...els.arena.innerHTML.matchAll(/<img class="sprite" src="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(urls.length,4);
  assert.ok(urls.every(u=>u.startsWith('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/')));
  assert.ok(urls.includes(run(`spriteURL(b.p1.active[0].species)`)));
  assert.equal(new Set(made.map(i=>i.url)).size,made.length,'each image is requested once');
});
test('a missing or blocked image keeps the type emblem',async()=>{
  const {Image}=images(()=>false);
  const {els}=page('?team=sun&opponent=rain',storage(),{Image});
  await tick();
  assert.doesNotMatch(els.arena.innerHTML,/class="sprite"/);
  assert.equal((els.arena.innerHTML.match(/<svg aria-hidden="true" viewBox="0 0 24 24"/g)||[]).length,4);
});
test('only the PokeAPI image host is allowed, online and in the offline file',()=>{
  const policy=`<meta http-equiv="Content-Security-Policy" content="img-src 'self' data: https://raw.githubusercontent.com">`;
  assert.ok(html.includes(policy));
  const offline=require(path.join(docs,'offline.js'));
  const file=offline(offline.files.map(f=>fs.readFileSync(path.join(docs,f),'utf8')));
  assert.ok(file.includes(policy));
  assert.ok(file.includes('const SpriteIds'));
});
