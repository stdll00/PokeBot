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
function page(search){
  const els={},errors=[];
  const document={getElementById:id=>els[id]||(els[id]=element()),createElement:element,
    querySelectorAll:()=>[],addEventListener(){}};
  const context=vm.createContext({document,setTimeout,clearTimeout,structuredClone,crypto,URLSearchParams,URL,Blob,
    location:{search,protocol:'https:'},console:{...console,error:e=>errors.push(e)}});
  for(const src of scripts)vm.runInContext(fs.readFileSync(path.join(docs,src),'utf8'),context,{filename:src});
  return {els,errors,run:code=>vm.runInContext(code,context)};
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
