'use strict';
// The team editor on the built site: picking Pokémon in Japanese, the sets that
// come with them, and the messages for teams that cannot battle.
const test=require('node:test');
const assert=require('node:assert/strict');
const {page,storage}=require('./page.cjs');
const pick=(run,id)=>run(`handle('add',{});handle('choose',{id:${JSON.stringify(id)}})`);
const own=['Garchomp','Dragonite','Incineroar','Amoonguss'];
function build(run,names=own){
  run(`handle('team',{});handle('empty',{});handle('choose',{id:${JSON.stringify(names[0])}})`);
  for(const name of names.slice(1))pick(run,name);
}
test('every Pokémon on offer has a legal starting set, a Japanese name and an image',()=>{
  const {run}=page('');
  const bad=run(`TeamDex.species.flatMap(({name})=>{
    const set=starter(name),problems=teamProblems([set]).filter(x=>!x.startsWith('あと'));
    const words=[name,set.ability,...set.moves].filter(x=>!namesByID.get(toID(x)));
    if(set.item&&teamName(set.item)===set.item)words.push(set.item);
    const s=Dex.species.get(name);
    if(!(SpriteIds[s.id]>0))words.push('no image');
    return problems.length||words.length?[name+' '+[...problems,...words].join()]:[];
  })`);
  assert.equal(run('TeamDex.species.length'),694);
  assert.deepEqual([...bad],[]);
  assert.deepEqual([...run(`TeamDex.items.filter(x=>teamName(x)===esc(x))`)],[]);
  // Every move a Pokémon can learn is on the list, so each needs a name too.
  assert.deepEqual([...run(`[...new Set(TeamDex.species.flatMap(s=>[...Dex.species.getMovePool(toID(s.name))]))].filter(id=>!namesByID.get(id))`)],[]);
});
test('names have one meaning each, and the editor agrees with the ready-made teams',()=>{
  const {run}=page('');
  assert.deepEqual([...run(`Object.keys(Roster.ja).filter(k=>TeamDex.ja[k]&&TeamDex.ja[k]!==Roster.ja[k])`)],[]);
  assert.equal(run('new Set(TeamDex.species.map(s=>jp(s.name))).size'),694);
  assert.equal(run(`jp('Metronome')`),'ゆびをふる');
  assert.equal(run(`teamName('Metronome')`),'メトロノーム');
});
test('a person picks four Pokémon in Japanese and battles with them',()=>{
  const {els,errors,run,localStorage}=page('');
  assert.match(els.orders.innerHTML,/手持ちを変える/);
  build(run,own.slice(0,3));
  assert.match(els.dialog.innerHTML,/あと1匹選ぶと対戦できます。/);
  assert.match(els.dialog.innerHTML,/data-do="apply" disabled/);
  pick(run,own[3]);
  assert.doesNotMatch(els.dialog.innerHTML,/data-do="apply" disabled/);
  assert.match(els.dialog.innerHTML,/ガブリアス＋カイリュー/);
  assert.doesNotMatch(els.dialog.innerHTML,/undefined|NaN|\[object/);
  run(`handle('apply',{})`);
  assert.equal(run('b.p1.pokemon.map(p=>p.species.name).join()'),own.join());
  assert.equal(run('teams[1].id'),'rain');
  assert.deepEqual(errors,[]);
  // The battle and the team are both there after a reload, also from a link.
  const again=page('',localStorage);
  assert.equal(again.run('b.p1.pokemon.map(p=>p.species.name).join()'),own.join());
  const linked=page('?team=sun&opponent=rain',localStorage);
  assert.equal(linked.run('mine.length+mine[0].title'),'1ガブリアス＋カイリュー');
  linked.run(`handle('team',{})`);
  assert.match(linked.els.dialog.innerHTML,/<optgroup label="自分で組んだチーム"><option value="custom:/);
});
test('search takes hiragana, katakana, English and a type, and marks what is taken',()=>{
  const {els,run}=page('');
  build(run,['Garchomp']);
  run(`handle('add',{})`);
  const found=(text,type='')=>{run(`editing.find=${JSON.stringify(text)};editing.type='${type}'`);return [...run('pickList()').matchAll(/data-id="([^"]*)"( disabled)?/g)].map(m=>m[1]+(m[2]||''));};
  assert.deepEqual(found('がぶりあす'),['Garchomp disabled']);
  assert.deepEqual(found('カイリュ'),['Dragonite']);
  assert.deepEqual(found('hydreig'),['Hydreigon']);
  assert.ok(found('ひすい','Fire').includes('Arcanine-Hisui'));
  assert.deepEqual(found('みゅうつー'),[]);
  assert.match(run('pickList()'),/見つかりませんでした/);
  assert.equal(found('').length,60);
  run(`handle('all',{})`);
  assert.equal([...els.picks.innerHTML.matchAll(/data-id=/g)].length,694);
});
test('moves, item, ability, Tera type and stats can each be changed',()=>{
  const {els,run}=page('');
  build(run);
  const set=()=>JSON.parse(run('JSON.stringify(setsOf(draft.teams[0])[0])'));
  const change=(id,value)=>run(`teamChange({id:'${id}',value:${JSON.stringify(value)},dataset:{}})`);
  run(`handle('edit',{k:0});handle('pickmove',{k:1})`);
  assert.match(els.dialog.innerHTML,/もう覚えています/);
  run(`handle('choose',{id:'Fire Fang'});handle('pickitem',{});`);
  // Items held by the others cannot be picked twice.
  assert.match(els.dialog.innerHTML,/data-id="Sitrus Berry" disabled/);
  run(`handle('choose',{id:'Choice Band'})`);
  change('setability','Sand Veil');change('settera','Fire');change('setspread','Jolly:4/252/0/0/0/252');
  assert.equal(set().moves[1],'Fire Fang');
  assert.deepEqual([set().item,set().ability,set().teraType,set().nature,set().evs.spe],['Choice Band','Sand Veil','Fire','Jolly',252]);
  // The total stays within 510 whatever the slider asks for.
  run(`teamInput({id:'',value:'252',dataset:{ev:'hp'}})`);
  assert.equal(set().evs.hp,4);
  // The numbers shown are the ones the battle uses.
  const shown=JSON.parse(run('JSON.stringify(realStats(setsOf(draft.teams[0])[0]))'));
  run(`handle('editback',{});handle('apply',{})`);
  assert.deepEqual(shown,JSON.parse(run('JSON.stringify({hp:b.p1.pokemon[0].maxhp,...b.p1.pokemon[0].storedStats})')));
  assert.equal(run('b.p1.pokemon[0].item'),'choiceband');
});
test('one Pokémon of a ready-made team can be replaced without changing the original',()=>{
  const {run}=page('?team=J040&opponent=rain');
  const before=run(`Roster.roster[0].packed`);
  run(`handle('team',{});handle('edit',{k:3});handle('swapout',{});handle('choose',{id:'Garchomp'});handle('apply',{})`);
  assert.equal(run('b.p1.pokemon.map(p=>p.species.id).join()'),'sneaselhisui,espathra,flamigo,garchomp');
  assert.equal(run('teams[0].id+teams[0].trigger'),'customundefined');
  assert.equal(run('Roster.roster[0].packed'),before);
});
test('the opponent can be built too, and an unfinished team stops the start',()=>{
  const {els,run}=page('');
  run(`handle('team',{});handle('tab',{i:1});handle('empty',{});handle('choose',{id:'Tyranitar'});handle('tab',{i:0});handle('apply',{})`);
  assert.equal(run('dialog.open'),true);
  assert.equal(run('tab'),1);
  assert.match(els.toast.textContent,/相手の手持ちを直すと/);
  for(const name of own.slice(0,3))pick(run,name);
  run(`handle('apply',{})`);
  assert.equal(run('b.p2.pokemon[0].species.id'),'tyranitar');
});
test('own teams can be switched, reordered and deleted, and old saves join the list',()=>{
  const {els,run,localStorage}=page('');
  build(run);
  run(`handle('down',{k:0})`);
  build(run,['Tyranitar','Excadrill','Rillaboom','Primarina']);
  assert.equal(run('mine.map(t=>setsOf(t)[0].species).join()'),'Tyranitar,Dragonite');
  run(`handle('forget',{})`);
  assert.match(els.dialog.innerHTML,/本当に消す/);
  run(`handle('forget',{})`);
  assert.equal(run('mine.length'),1);
  const old=JSON.parse(localStorage.getItem('pokebot:v1'));
  const packed=run(`Roster.roster.find(t=>t.id==='sun').packed`);
  delete old.mine;old.battle=null;old.teams[0]={id:'custom',title:'マイチーム',packed};
  const store=storage();store.setItem('pokebot:v1',JSON.stringify(old));
  const again=page('',store);
  assert.equal(again.run('mine.length+mine[0].title'),'1マイチーム');
  for(const mine of ['3','[null,{"id":"custom"},{"id":"custom","key":"a","packed":""}]']){
    const broken=storage();broken.setItem('pokebot:v1',`{"mine":${mine}}`);
    assert.equal(page('',broken).run('mine.length'),0);
  }
});
test('teams that break the rules are explained in Japanese',()=>{
  const {els,run}=page('');
  run(`handle('team',{})`);
  const text=run(`Teams.export(Teams.unpack(Roster.roster.find(t=>t.id==='rain').packed))`);
  const load=changed=>{els.paste={value:changed};run(`handle('import',{})`);return els['import-error']?.textContent;};
  assert.match(load(text.replace('Pelipper','Koraidon')),/^「?コライドン|Koraidon」?はレギュレーションHでは使えません。$/);
  assert.match(load(text.replace('- Tailwind','- Spore')),/^ペリッパーはキノコのほうしを覚えません。/);
  assert.match(load(text.replace(/^EVs: .*$/m,'EVs: 252 HP / 252 Atk / 252 Def')),/^ペリッパーの努力値は合計510までです。$/);
  assert.match(load(text.replace(/@ .*/g,'@ Leftovers')),/同じ持ち物は1つまでです。/);
  assert.match(load(text.replace('- Protect','- Nosuchmove')),/という技は見つかりません。/);
  load(text);
  assert.equal(run('setsOf(draft.teams[0]).length'),4);
  assert.deepEqual([...run('teamProblems([starter("Garchomp"),starter("Garchomp"),starter("Rotom-Wash"),starter("Rotom-Heat")])')].slice(0,1),['ガブリアスは1匹しか入れられません。']);
});
