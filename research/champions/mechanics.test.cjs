'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Battle,format,formatid,make,validate}=require('./rules.cjs');
const {list,configure,set}=require('./teams.cjs');
const {logOf,play,schedule}=require('./play.cjs');
const {classify,has,keys,value}=require('./events.cjs');
const {compare,points}=require('./summary.cjs');
const {comparisons}=require('./comparisons.cjs');
const rows=list(),fixtures=schedule('screen');
function plan(id,mode) {
  const row=rows.find(p=>p.id===id);
  return configure(row,mode||row.selected);
}
function sample(id,number,mode) {
  const p=plan(id,mode),{opponent,seed}=fixtures[number-1].samples[0];
  const g=play(p,opponent,seed);
  return {...g,mask:classify(g,p)};
}
function checkFlags(mask,names,expect=true){
  for(const k of names.split(' '))assert.equal(has(mask,k),expect,k);
}

test('all proposed four-mon selections are legal, including both controls',()=>{
  for(const p of rows) {
    const ids=new Set(p.modes);
    assert.equal(ids.size,p.modes.length);
    for(const mode of p.modes){
      const v=configure(p,mode);
      assert.equal(v.six.length,6);
      assert.equal([...v.order].sort().join(''),'1234');
    }
    for(const [a,b] of comparisons(p))assert.ok(ids.has(a)&&ids.has(b)&&a!==b);
  }
  assert.throws(()=>validate([make('Chandelure','Air Balloon','Flash Fire','bulky','skillswap,heatwave,shadowball,energyball'),
    set('armor'),set('magician'),set('coach')]),/Skill Swap/i);
  assert.throws(()=>validate([make('Rillaboom','Miracle Seed','Grassy Surge','strong','beatup,fakeout,grassyglide,woodhammer'),
    set('black'),set('cotton'),set('volcano')]),/Beat Up/i);
});

test('Garbodor passes boosts to Flamigo and White Herb cancels the Defense drop',()=>{
  const {plans,variant,simulate,score}=require('./confirm.cjs');
  const {schedule}=require('./challenge.cjs');
  const plan=plans(__dirname+'/transfer-confirm.csv').find(p=>p.id==='H136');
  const {opponent,seed}=schedule('fresh',{series:22,n:4}).find(d=>d.id==='O026').samples[1];
  function run(mode){
    const p=variant(plan,mode),g=simulate(p,opponent,seed);
    return {log:g.log,mask:score(g,p)};
  }
  const a=run('cash'),b=run('cashScrappy');
  checkFlags(a.mask,'win policyGift costar copyKO recipe');
  checkFlags(b.mask,'policyGift');
  checkFlags(b.mask,'win costar',false);
  assert(a.log.some(l=>l.includes('|-ability|p1b: Garbodor|Weak Armor')));
  assert(a.log.some(l=>l.includes('|-enditem|p1a: Flamigo|White Herb')));
});

test('Battle Bond with no opponent taking damage and a Costar copy',()=>{
  const p=plan('V002');
  const guards=validate([
    make('Dragonite','','Multiscale','physical','extremespeed,dragonclaw,protect,icepunch'),
    make('Garchomp','','Rough Skin','jolly','earthquake,dragonclaw,protect,rockslide'),set('bird'),set('tiger')]);
  const b=new Battle({format,formatid,seed:[4,23,27,56]});
  try {
    b.setPlayer('p1',{name:'Blue',team:p.packed});
    b.setPlayer('p2',{name:'Red',team:guards.packed});
    b.makeChoices('team 1234','team 1234');
    b.makeChoices('move petalblizzard, move surf','move protect, move protect');
    assert.equal(b.requestState,'switch');
    assert.equal(b.p1.pokemonLeft,3);
    assert.ok(b.p2.pokemon.every(q=>q.hp===q.maxhp));
    assert.equal(b.p1.active[1].item,'choicespecs');
    b.makeChoices();
    assert.equal(b.p1.active[0].ability,'costar');
    for(const q of b.p1.active)assert.deepEqual([q.boosts.atk,q.boosts.spa,q.boosts.spe],[3,3,1]);
    const g={log:logOf(b.log),actions:[],states:[]};
    checkFlags(classify(g,p),'weak policy gift shed onlyAlly bond friendlyKO boostCopy recipe');
  }finally{b.destroy();}
});
test('Commander on entry and after Simple Beam, then toxic exit',()=>{
  const d=sample('V001',1,'direct');
  checkFlags(d.mask,'commander');
  checkFlags(d.mask,'amp',false);
  const g=sample('V001',1);
  for(const stat of ['atk','spa','spe','def','spd'])assert.ok(g.log.some(l=>l.startsWith('|-boost|p1a: Dondozo|'+stat+'|4')));
  checkFlags(g.mask,'exit simple amp boostCopy recipe copyKO win');
});
test('Anger Point twice copied does not imply victory',()=>{
  const g=sample('V003',4);
  checkFlags(g.mask,'anger psych costar both triple copyMax copyKO recipe');
  checkFlags(g.mask,'win',false);
});
test('Contrary reverses both Octolock drops',()=>{
  checkFlags(sample('V004',2).mask,'octo dual storm recipe');
});
test('two successful Mega Glalie attacks separated by a revival',()=>{
  checkFlags(sample('V005',23).mask,'blast double revive iceDouble recipe twice win');
});
test('the second Skill Swap gives Flash Fire to Mega Golisopod',()=>{
  const g=sample('V006',2);
  checkFlags(g.mask,'firstSwap flash recipe');
  assert.ok(g.states.some(s=>s.some(t=>t?.ability==='flashfire'&&t.species==='Golisopod-Mega')));
});
test('Coaching targets the ally that received Flash Fire',()=>{
  assert.ok([1,2,3,4].some(k=>{
    const p=plan('V006','coach'),{opponent,seed}=fixtures[3].samples[k-1];
    const g=play(p,opponent,seed);
    return g.log.some(l=>l.startsWith('|move|p1a: Pawmot|Coaching|p1b: Golisopod'));
  }));
});
test('Justified must activate before Mega Evolution',()=>{
  checkFlags(sample('V007',1).mask,'justified late direct recipe multi');
  checkFlags(sample('V007',1,'premature').mask,'justified late direct recipe',false);
});
test('flags above bit 31, paired wins and non-farmable awards',()=>{
  const all=keys.reduce((x,k)=>x+value[k],0);
  for(const k of keys) {
    assert.ok(has(all,k));
    assert.ok(!has(all-value[k],k));
  }
  const sample={id:'mock',modes:['m','p'],games:[[[1,0],[0,1]],[[all,1],[all,0]]]};
  const r=compare(sample,'m','p',true);
  assert.deepEqual([r.gain,r.loss,r.recipeGain,r.up,r.down,r.blocks],[2,1,1,1,0,2]);
  assert.equal(points(2,4,3,{winRecipe:1},{recipe:5}).romance,-3.75);
});
