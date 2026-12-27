'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {turnOne,parse,build,predict}=require('./pvp.cjs');
const {profiles,overlap}=require('./pvp-report.cjs');
const {measure}=require('./pvp-actions.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const {Teams}=require('@pkmn/sim');
const {roster}=require('./bench.cjs');

test('turn one preserves visible moves, switches and tera without counting replacements',()=>{
  const events=[
    '|switch|p1a: A|Incineroar, L50, M|100/100',
    '|-terastallize|p2b: B|Water',
    '|move|p1b: C|Protect|p1b: C',
    '|move|p2a: D|U-turn|p1a: A',
    '|switch|p2a: E|Maushold, L50|100/100',
    '|cant|p2b: B|flinch',
    '|upkeep','|switch|p2b: F|Kingambit, L50|100/100',
    '|turn|2','|move|p2b: F|Iron Head|p1a: A'
  ];
  assert.deepEqual(turnOne(events),[{moves:['switch','protect'],tera:-1},{moves:['uturn',''],tera:1}]);
});
test('open sheets identify both leads, cosmetic forms and ally Beat Up independently of names',()=>{
  const names=['Maushold-Four','Annihilape','Pelipper','Archaludon','Gholdengo','Incineroar'];
  const sheet=Teams.pack(names.map(species=>({species,moves:['Protect','Beat Up'],ability:'Friend Guard'})));
  const log=['|player|p1|one|','|player|p2|two|','|showteam|p1|'+sheet,'|showteam|p2|'+sheet,
    '|switch|p1a: friend|Maushold-Four, L50|100/100','|switch|p1b: ape|Annihilape, L50|100/100',
    '|switch|p2a: f|Pelipper, L50|100/100','|switch|p2b: g|Archaludon, L50|100/100',
    '|turn|1','|move|p1a: friend|Beat Up|p1b: ape','|move|p2b: g|Beat Up|p1a: friend',
    '|upkeep','|turn|2','|win|two'].join('\n');
  const row=parse(log);
  assert.deepEqual(row.leads,[['Maushold','Annihilape'],['Pelipper','Archaludon']]);
  assert.deepEqual(row.allyBeat,[true,false]);
  assert.equal(row.winner,1);
  assert.deepEqual(Teams.unpack(build(row.preview[1],{}).packed).map(s=>s.species),[names[2],names[3],names[0],names[1]]);
  assert.equal(parse(log.replace('|turn|2','')),undefined);
});
test('rank-free overlap keeps partner combinations and species separate',()=>{
  const a=profiles([['A','B'],['C','D']]), b=profiles([['C','A'],['B','D']]);
  assert.equal(overlap(a.species,b.species),1);
  assert.equal(overlap(a.pairs,b.pairs),0);
  assert.equal(overlap(a.pairs,profiles([['B','A']]).pairs),.5);
});
test('the simulated first turn is observable, and invisible actions are not evaluated',()=>{
  const teams=['swift','psychic'].map(id=>roster.find(t=>t.id===id));
  const normal=predict({teams},17,'normal');
  assert.ok(normal.observed.some(s=>s.moves.some(Boolean)));
  const human=structuredClone(normal.choices);
  human[0].moves[0]='';
  human[1].tera=human[1].tera===0?1:0;
  const out=measure([{normal,human}],'normal');
  assert.equal(out.visible,3);
  assert.equal(out.same,3);
  assert.equal(out.complete,1);
  assert.equal(out.sameBoth,1);
  assert.equal(out.sameBothTera,0);
});
test('peer sample sizes, per-month tallies and 24 previous teams reconcile',()=>{
  const input=name=>loadCSV(__dirname+'/pvp-'+name+'.csv');
  const pairs=input('pairs'),openings=input('actions');
  const prev=loadCSV(__dirname+'/league-results.csv');
  for(const {id,poolRate,leagueRate} of prev){
    const p=pairs.find(r=>r.id===id);
    assert.equal(p.poolPct,poolRate);
    assert.equal(p.leaguePct,leagueRate);
    assert.ok(+p.both>=+p.leads&&+p.leads>=+p.wins);
  }
  assert.equal(pairs.find(p=>p.id==='mice').leads,input('mice')[0].leads);
  for(const row of openings.filter(r=>r.subset==='all')){
    const parts=openings.filter(p=>p.level===row.level&&/^20/.test(p.subset));
    assert.equal(parts.length,5);
    for(const k of ['visible','complete','same','sameBoth','sameBothTera','switch','protect','tera','sides']){
      assert.equal(parts.reduce((acc,p)=>acc+Number(p[k]),0),Number(row[k]));
    }
  }
});
