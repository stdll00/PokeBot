'use strict';
// What the battle screen says against what the simulator holds.
const test=require('node:test');
const assert=require('node:assert/strict');
const {page}=require('./page.cjs');
// Teams for one situation: a mon is [species, moves, item, ability].
const helpers=`
  function mon([species,moves,item='',ability='']){
    return {name:species,species,moves,item,ability:ability||TeamRules.species.get(species).abilities[0],nature:'Modest',
      evs:every(0,{hp:252,spa:252}),ivs:every(31),level:50,teraType:'Water',gender:''};
  }
  function stage4(ours,theirs,seed=[1,2,3,4]){
    const rest=[['Snorlax',['Splash']],['Milotic',['Splash']]];
    teams=[ours,theirs].map((list,i)=>({id:'custom',title:'P'+(i+1),packed:Teams.pack([...list,...rest].map(mon))}));
    stop();b=null;told.clear();logIndex=0;logRows=[];logItems=[];$('log').replaceChildren();
    b=watching(()=>engine.start(teams,seed));nextPlayer();readLog();
  }
  // One turn with the given orders, shown as the page shows it.
  function play(p1,p2=['splash','splash']){
    const from=logRows.length;
    watching(()=>engine.resolve(b,[p1,p2].map(pair=>pair.map(m=>({cmd:'move '+m})))));
    readLog();nextPlayer();
    return logRows.slice(from);
  }
  const tags=()=>[...$('arena').innerHTML.matchAll(/<span class="env[^>]*>(.*?)<\\/span>/g)].map(m=>m[1].replace(/<svg.*?<\\/svg>/g,'').replace(/<[^>]*>/g,' ').replace(/ +/g,' ').trim());
`;
const idle=[['Snorlax',['Splash']],['Dondozo',['Splash']]];
const strip=text=>text.replace(/<svg.*?<\/svg>/gs,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
test('Draco Meteor after Electro Shot shows where special attack ends, in the log and on the plate',()=>{
  const {run,els,errors}=page('');
  run(helpers);
  for(const [lead,wait,seed] of [[['Pelipper',['Splash'],'','Drizzle'],false,1],[['Snorlax',['Splash']],true,3]]){
    run(`stage4(${JSON.stringify([lead,['Archaludon',['Electro Shot','Draco Meteor'],'','Stamina']])},${JSON.stringify(idle)},[${seed},2,3,4])`);
    const first=run(`play(['splash','electroshot 1'])`);
    assert.ok(first.includes('ブリジュラス の 特攻 が上がった（0 → ＋1）'),first.join('\n'));
    if(wait)run(`play(['splash','1'])`);
    const second=run(`play(['splash','dracometeor 1'])`);
    assert.ok(second.includes('ブリジュラス の 特攻 が 2 段階下がった（＋1 → −1）'),second.join('\n'));
    assert.equal(run('b.p1.active[1].boosts.spa'),-1);
    assert.match(els.arena.innerHTML,/<span class="bad">特攻-1<\/span>/);
  }
  assert.deepEqual(errors,[]);
});
test('field effects count down to the turn on which they end',()=>{
  const {run}=page('');
  run(helpers);
  run(`stage4(${JSON.stringify([['Pelipper',['Tailwind','Splash'],'','Drizzle'],['Grimmsnarl',['Reflect','Splash'],'Light Clay','Prankster']])},${JSON.stringify([['Snorlax',['Splash']],['Hatterene',['Trick Room','Splash']]])})`);
  // Rain from Drizzle is there from the first turn.
  assert.deepEqual([...run('tags()')],['雨 残り5']);
  run(`play(['tailwind','reflect'],['splash','trickroom'])`);
  const seen=[[...run('tags()')]];
  const ends={};
  for(let n=0;n<8;n++){
    const turn=run('b.turn');
    for(const row of run(`play(['splash','splash'])`))if(/終わった|元に戻った/.test(row))ends[row]=turn;
    seen.push([...run('tags()')]);
  }
  assert.deepEqual(seen.slice(0,5),[
    ['雨 残り4','トリックルーム 残り4','P1 追い風 残り3','P1 リフレクター 残り7'],
    ['雨 残り3','トリックルーム 残り3','P1 追い風 残り2','P1 リフレクター 残り6'],
    ['雨 残り2','トリックルーム 残り2','P1 追い風 残り1','P1 リフレクター 残り5'],
    ['雨 残り1','トリックルーム 残り1','P1 リフレクター 残り4'],
    ['P1 リフレクター 残り3'],
  ]);
  assert.deepEqual(ends,{'P1 の 追い風 が終わった。':4,'天候が元に戻った':5,'トリックルーム が終わった。':5,'P1 の リフレクター が終わった。':8});
});
test('foes and the ally are chosen from separate rows, in the order of the field',()=>{
  const {run,els}=page('?team=swift&opponent=rain');
  run(helpers);
  const rows=()=>[...els.orders.innerHTML.matchAll(/<div class="aim (\w+) (\w+)">(.*?)<\/div>/gs)].map(([,side,kind,body])=>
    ({side,kind,seats:[...body.matchAll(/<(button|span class="seat-off")(.*?)<\/(?:button|small><\/span>)/gs)].map(m=>[/data-loc="(-?\d)"/.exec(m[2])?.[1]??null,strip('<'+m[0])])}));
  const us=[['Garchomp',['Dragon Claw']],['Pelipper',['Hurricane']]];
  run(`mode='single';manual=0;stage4(${JSON.stringify(us)},${JSON.stringify(idle)});handle('move',{id:'dragonclaw'})`);
  let [top,bottom]=rows();
  assert.deepEqual([top.kind,top.side,bottom.kind,bottom.side],['foe','red','ally','blue']);
  assert.deepEqual(top.seats.map(s=>s[0]),['1','2']);
  assert.match(top.seats[0][1],/カビゴン 左 HP/);assert.match(top.seats[1][1],/ヘイラッシャ 右 HP/);
  assert.deepEqual(bottom.seats.map(s=>s[0]),[null,'-2']);
  assert.match(bottom.seats[0][1],/ガブリアス 技を使う/);assert.match(bottom.seats[1][1],/ペリッパー 右 HP/);
  // The same species on both sides stays apart in the chosen order.
  run(`handle('target',{loc:-2})`);
  assert.match(els.orders.innerHTML,/ドラゴンクロー → 味方のペリッパー/);
  // From the far side the rows follow the field: own side above.
  run(`manual=1;stage4(${JSON.stringify(idle)},${JSON.stringify(us)});handle('slot',{k:1});handle('move',{id:'hurricane'})`);
  [top,bottom]=rows();
  assert.deepEqual([top.kind,top.side,bottom.kind,bottom.side],['ally','red','foe','blue']);
  assert.deepEqual([top.seats.map(s=>s[0]),bottom.seats.map(s=>s[0])],[['-1',null],['1','2']]);
});
test('a charging move shows the damage after its own boost, and when it lands',()=>{
  const {run,els}=page('');
  run(helpers);
  for(const [lead,item,wait] of [['Pelipper','',false],['Snorlax','Power Herb',false],['Snorlax','',true]]){
    run(`stage4(${JSON.stringify([[lead,['Splash'],'',lead==='Pelipper'?'Drizzle':''],['Archaludon',['Electro Shot','Protect'],item,'Stamina']])},${JSON.stringify([['Snorlax',['Splash'],'','Thick Fat'],['Dondozo',['Splash']]])})`);
    const d=run(`engine.damages(b,0)[1][false].electroshot[1]`),hp=run('b.p2.active[0].hp');
    assert.equal(d.wait,wait);
    run(`handle('slot',{k:1})`);
    assert.equal(els.orders.innerHTML.includes('当たるのは次のターン'),wait);
    run(`play(['splash','electroshot 1'])`);
    if(wait){assert.equal(run('b.p2.active[0].hp'),hp);run(`play(['splash','1'])`);}
    const dealt=(hp-run('b.p2.active[0].hp'))/run('b.p2.active[0].maxhp');
    if(!run(`b.log.some(l=>l.startsWith('|-crit'))`))assert.ok(dealt>=d.min-1e-9&&dealt<=d.max+1e-9,`${dealt} not in ${d.min}..${d.max}`);
  }
});
test('damage is still shown on later turns, for charging moves too',()=>{
  const {run,els}=page('');
  run(helpers);
  run(`mode='single';manual=0;stage4(${JSON.stringify([['Pelipper',['Splash'],'','Drizzle'],['Archaludon',['Electro Shot','Meteor Beam','Splash'],'','Stamina']])},${JSON.stringify([['Snorlax',['Splash'],'','Thick Fat'],['Dondozo',['Splash']]])})`);
  for(const order of ['electroshot 1','splash','splash']){
    const turn=run('b.turn'),d=run(`engine.damages(b,0)[1][false]`);
    for(const id of ['electroshot','meteorbeam'])for(const loc of [1,2])assert.ok(d[id][loc]?.max>0,`${id} on turn ${turn}`);
    run(`handle('slot',{k:1})`);
    assert.equal((els.orders.innerHTML.match(/<small class="reach">/g)||[]).length,2,'turn '+turn);
    run(`play(['splash','${order}'])`);
    assert.equal(run('b.turn'),turn+1);
  }
});
test('a move sealed by Imprison is not offered, and does not stop the CPU',async()=>{
  const {run,els,errors}=page('');
  run(helpers);
  const us=[['Hatterene',['Imprison','Protect','Calm Mind']],['Snorlax',['Splash']]],them=[['Snorlax',['Splash']],['Milotic',['Protect','Splash']]];
  run(`mode='single';manual=1;stage4(${JSON.stringify(us)},${JSON.stringify(them)});play(['imprison','splash'])`);
  run(`handle('slot',{k:1})`);
  assert.match(els.orders.innerHTML,/disabled data-do="move" data-id="protect"/);
  // The CPU asks for the sealed move first and then has to choose again.
  run(`{manual=0;mode='single';nextPlayer();
    const real=engine.decide;let asked=0;
    engine.decide=(...args)=>{const list=engine.choices(b.p2),sealed=list.find(p=>p[1].id==='protect');if(sealed){asked++;return sealed;}return list.find(p=>p[1].id==='splash'&&p[0].id);};
    committed[0]=engine.choices(b.p1).find(p=>p[0].id==='calmmind'&&p[1].id);globalThis.asked=()=>asked;playStep();}`);
  await new Promise(resolve=>setTimeout(resolve,80));
  assert.equal(run('asked()'),1);
  assert.equal(run('b.turn'),3);
  assert.equal(run('mode'),'single');
  assert.deepEqual(errors,[]);
});
test('log lines name the cause, the target and what was lost',()=>{
  const {run}=page('');
  run(helpers);
  run(`stage4(${JSON.stringify([['Incineroar',['Knock Off','Parting Shot','Taunt','Splash'],'','Intimidate'],['Garchomp',['Earthquake','Protect'],'Life Orb','Rough Skin']])},${JSON.stringify([['Snorlax',['Protect','Splash'],'Leftovers'],['Milotic',['Splash'],'Clear Amulet','Marvel Scale']])})`);
  assert.ok(run('logRows').includes('カビゴン の 攻撃 が下がった（0 → −1）'));
  assert.ok(run('logRows').includes('ミロカロス の 能力 は下がらない（クリアチャーム）'));
  const one=run(`play(['knockoff 1','earthquake'],['protect','splash'])`);
  assert.ok(one.includes('カビゴン は攻撃から身を守った！'),one.join('\n'));
  assert.ok(one.some(row=>/^ミロカロス に \d+ のダメージ　HP \d+\/\d+$/.test(row)),one.join('\n'));
  assert.ok(one.some(row=>/^ガブリアス に \d+ のダメージ（いのちのたま）/.test(row)));
  const two=run(`play(['knockoff 1','protect'])`);
  assert.ok(two.includes('カビゴン は たべのこし を失った。（はたきおとす）'),two.join('\n'));
  const three=run(`play(['taunt 1','protect'])`);
  assert.ok(three.includes('カビゴン は挑発に乗った。攻撃技しか出せない。'),three.join('\n'));
});
// Random teams from all 694 Pokémon with random orders reach the odd rules:
// Contrary, Simple, Defiant, White Herb, Illusion, Baton Pass, Court Change.
test('over random battles the log, the plates and the counters agree with the simulator',()=>{
  const {run,errors}=page('');
  const {bad,count}=JSON.parse(run(`(()=>{
    stop();mode='auto';playing=false;
    let s=${+process.env.LOG_TEST_SEED||2027};const rnd=n=>{s=(s*1103515245+12345)&0x7fffffff;return Math.floor(s/65536)%n;};
    const names=TeamDex.species.map(x=>x.name),bad=[],count={boosts:0,hp:0,effects:0,ends:0};
    const team=()=>{for(;;){
      const used=[],base=new Set(),sets=[];
      while(sets.length<4){
        const species=names[rnd(names.length)],kind=TeamRules.species.get(species).baseSpecies;
        if(base.has(kind))continue;
        base.add(kind);
        const info=teamInfo.get(species),set=starter(species,used),pool=[...info.moves],items=info.items.filter(x=>!used.includes(x));
        set.moves=[];while(set.moves.length<4&&pool.length)set.moves.push(pool.splice(rnd(pool.length),1)[0]);
        set.ability=info.abilities[rnd(info.abilities.length)];
        if(items.length)set.item=items[rnd(items.length)];
        used.push(set.item);sets.push(set);
      }
      try{return engine.custom(Teams.export(sets));}catch{}
    }};
    const value=t=>t==='0'?0:(t[0]==='＋'?1:-1)*Number(t.slice(1));
    const none=()=>({atk:0,def:0,spa:0,spd:0,spe:0,accuracy:0,evasion:0});
    for(let g=0;g<${+process.env.LOG_TEST_GAMES||90};g++){
      teams=[team(),team()];
      b=null;told.clear();logIndex=0;logRows=[];logItems=[];$('log').replaceChildren();
      b=watching(()=>engine.start(teams,[g,5,6,7]));
      // Stage and HP as a reader of the log would have them.
      const stages=new Map(),hp=new Map();
      const read=()=>{
        const from=logIndex,kept=new Map(told),log=[...b.log];
        for(let i=from;i<log.length;i++){
          const split=log[i].startsWith('|split|');
          if(split)i++;
          const line=log[i],now=kept.get(i);
          if(split)i++;
          const [,event,who='',key='']=line.split('|');
          const said=event==='turn'||quiet.has(event)?null:tell(line,now,0);
          if(!said){
            if(event!=='turn'&&!quiet.has(event)&&!/silent|upkeep|Roost/.test(line))bad.push('no text: '+line);
            for(const [q,d] of now?.change||[])hp.set(q,(hp.get(q)??q.maxhp)+d);
            continue;
          }
          const text=said.html.replace(/<[^>]*>/g,'');
          if(/undefined|NaN|null|\\[object/.test(text)||/[A-Za-z]/.test(text.replace(/HP|PP|P[12]|ポリゴン[Zz]/g,'')))bad.push('wording: '+text);
          const seat=/^p[12][ab]/.test(who)?now.active[who[1]-1][who[2]==='b'?1:0]:null,p=seat?.p||b.sides[who[1]-1]?.pokemon.find(q=>q.name===who.slice(4));
          const everyone=now.active.flat().filter(Boolean);
          if(event==='-boost'||event==='-unboost'){
            const m=/（([−＋\\d]+)(?: → ([−＋\\d]+))?）/.exec(text),was=stages.get(p)||none();
            if(value(m[1])!==was[key])bad.push('stage before: '+text+' / '+was[key]);
            stages.set(p,{...was,[key]:value(m[2]||m[1])});count.boosts++;
          }else if(event==='-clearallboost'){for(const q of everyone)stages.set(q.p,none());}
          else if(event==='-clearboost')stages.set(p,none());
          else if(/^-(invert|swap|clearpositive)/.test(event)){for(const q of everyone)stages.set(q.p,{...q.boosts});}
          else if(['-setboost','-clearnegativeboost','-copyboost','-transform','switch','drag'].includes(event))stages.set(p,{...seat.boosts});
          if(event==='-damage'||event==='-heal'){
            const left=+/HP (\\d+)/.exec(text)[1],m=/ (\\d+) (のダメージ|回復)/.exec(text);
            const before=(hp.get(p)??p.maxhp)+(m?(m[2]==='回復'?1:-1)*m[1]:0);
            if(before!==left)bad.push('HP: '+text+' / '+before);
            count.hp++;
          }
          for(const [q,d] of now.change)hp.set(q,(hp.get(q)??q.maxhp)+d);
        }
        readLog();
        for(const p of b.getAllActive())if(JSON.stringify(stages.get(p)||none())!==JSON.stringify(p.boosts))bad.push('stage after the turn: '+p.name);
        for(const p of b.sides.flatMap(s=>s.pokemon))if((hp.get(p)??p.maxhp)!==p.hp)bad.push('HP after the turn: '+p.name);
      };
      read();
      const due=new Map();
      let mark=0;
      for(let n=0;n<120&&!b.ended;n++){
        if(b.requestState==='move'){
          renderField();
          const f=b.field,real=new Map();
          for(const [id,state] of [[f.weather,f.weatherState],[f.terrain,f.terrainState],...Object.entries(f.pseudoWeather),
            ...b.sides.flatMap((side,i)=>Object.entries(side.sideConditions).map(([id,state])=>['P'+(i+1)+id,state]))])if(id)real.set(id,state);
          const shown=[...$('arena').innerHTML.matchAll(/>残り(\\d+)</g)].map(m=>+m[1]).sort().join();
          if(shown!==[...real.values()].map(x=>x.duration).filter(Boolean).sort().join())bad.push('counts shown: '+shown);
          for(const [id,[state,last]] of due){
            const there=real.get(id)===state;
            if(b.turn>last){if(there)bad.push('outlived its count: '+id);else count.ends++;due.delete(id);}
            else if(!there){
              const cause=b.log.slice(mark).some(l=>/^\\|-(weather\\|(?!.*upkeep)|fieldstart|fieldend|sideend|swapside)/.test(l));
              if(!cause)bad.push('ended before its count: '+id);
              due.delete(id);
            }
          }
          for(const [id,state] of real)if(state.duration){
            const last=b.turn+state.duration-1;
            if(due.has(id)&&due.get(id)[1]!==last)bad.push('count moved: '+id);
            due.set(id,[state,last]);count.effects++;
          }
          mark=b.log.length;
        }
        for(let tries=0;tries<20;tries++){
          const orders=b.sides.map(side=>{const list=engine.choices(side);return list.length?list[rnd(list.length)]:null;});
          try{watching(()=>engine.resolve(b,orders));break;}
          catch(err){if(!/disabled/.test(err.message))bad.push(err.message);for(const side of b.sides)side.clearChoice();}
        }
        read();
      }
      b.destroy();
    }
    return JSON.stringify({bad:bad.slice(0,20),count});
  })()`));
  assert.deepEqual(bad,[]);
  assert.ok(count.boosts>300&&count.hp>1500&&count.effects>100&&count.ends>15,JSON.stringify(count));
  assert.deepEqual(errors,[]);
});
